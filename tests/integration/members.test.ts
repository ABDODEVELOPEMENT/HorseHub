import { describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import * as email from "@/lib/integrations/email";
import { removeFavorite, saveFavorite, listFavoriteIds } from "@/server/services/favorites";
import { changeRole, reactivateMember, sendResetLink, setVerification, suspendMember } from "@/server/services/members";
import { listNotifications, markNotificationsRead, notify } from "@/server/services/notifications";
import { fileReport, updateReportStatus } from "@/server/services/reports";
import { subscribe } from "@/server/realtime/bus";
import { failure, makeEquipment, makeHorse, makeUser, SUSPENDED } from "../support/factory";

const REASON = "Repeated reports of misleading adverts.";

describe("staff decisions about members", () => {
  it("suspending ends sessions, hides listings from search and tells open pages", async () => {
    const [staff, seller] = await Promise.all([makeUser("ADMIN"), makeUser("SELLER")]);
    await makeHorse(seller.id, { name: "Hidden Soon" });
    const events: string[] = [];
    const stop = await subscribe(seller.id, (e) => events.push(e.type));
    await suspendMember(staff, { userId: seller.id, reason: REASON });
    stop();
    expect(events).toEqual(["session.ended"]);
    expect(await db.user.findUniqueOrThrow({ where: { id: seller.id } })).toMatchObject({ status: "SUSPENDED", sessionVersion: 1, suspendedReason: REASON });
    const { searchHorses } = await import("@/lib/data/horses");
    expect((await searchHorses({ q: "Hidden" })).total).toBe(0);
    await reactivateMember(staff, { userId: seller.id });
    expect((await searchHorses({ q: "Hidden" })).total).toBe(1);
    expect(await db.auditEvent.count({ where: { actorId: staff.id, targetId: seller.id } })).toBe(2);
  });

  it("staff can't act on themselves or suspend other staff directly", async () => {
    const [staff, colleague] = await Promise.all([makeUser("ADMIN"), makeUser("ADMIN")]);
    expect(await failure(changeRole(staff, { userId: staff.id, role: "BUYER" }))).toBe("VALIDATION");
    expect(await failure(suspendMember(staff, { userId: staff.id, reason: REASON }))).toBe("VALIDATION");
    expect(await failure(suspendMember(staff, { userId: colleague.id, reason: REASON }))).toBe("CONFLICT");
  });

  it("role changes keep the data consistent", async () => {
    const [staff, buyer, seller, suspended] = await Promise.all([makeUser("ADMIN"), makeUser("BUYER"), makeUser("SELLER"), makeUser("BUYER", SUSPENDED)]);
    await makeEquipment(seller.id);
    expect(await failure(changeRole(staff, { userId: seller.id, role: "BUYER" }))).toBe("CONFLICT"); // has live listings
    expect(await failure(changeRole(staff, { userId: suspended.id, role: "ADMIN" }))).toBe("CONFLICT");
    await changeRole(staff, { userId: buyer.id, role: "SELLER" });
    expect((await db.user.findUniqueOrThrow({ where: { id: buyer.id } })).slug).toBeTruthy();
    expect(await changeRole(staff, { userId: buyer.id, role: "SELLER" })).toMatchObject({ changed: false });
  });

  it("verification notifies the seller and isn't possible for buyers", async () => {
    const [staff, seller, buyer] = await Promise.all([makeUser("ADMIN"), makeUser("SELLER"), makeUser("BUYER")]);
    await setVerification(staff, seller.id, true);
    expect(await db.user.findUniqueOrThrow({ where: { id: seller.id } })).toMatchObject({ verificationStatus: "VERIFIED", verifiedAt: expect.any(Date) });
    expect(await db.notification.count({ where: { userId: seller.id, type: "SELLER_VERIFIED" } })).toBe(1);
    expect(await failure(setVerification(staff, buyer.id, true))).toBe("NOT_FOUND");
  });

  it("a reset link is only reported as sent when the provider took it", async () => {
    const [staff, member] = await Promise.all([makeUser("ADMIN"), makeUser("BUYER")]);
    const send = vi.spyOn(email, "sendEmail").mockResolvedValue({ ok: false, reason: "send_failed" });
    expect(await failure(sendResetLink(staff, member.id))).toBe("UNAVAILABLE");
    expect(await db.adminAction.count({ where: { targetUserId: member.id } })).toBe(0);
    send.mockResolvedValue({ ok: true });
    await sendResetLink(staff, member.id);
    expect(await db.adminAction.count({ where: { targetUserId: member.id, type: "PASSWORD_RESET_SENT" } })).toBe(1);
  });
});

describe("notifications", () => {
  it("belong to one member", async () => {
    const [a, b] = await Promise.all([makeUser(), makeUser()]);
    await notify({ userId: a.id, type: "SECURITY", title: "For A", body: "Only A may see this." });
    const { items } = await listNotifications(a, { limit: 10 });
    expect(await listNotifications(b, { limit: 10 })).toMatchObject({ items: [] });
    expect(await markNotificationsRead(b, [items[0].id])).toMatchObject({ updated: 0 });
    expect(await markNotificationsRead(a)).toEqual({ updated: 1, unread: 0 });
  });

  it("page with a cursor", async () => {
    const user = await makeUser();
    await db.notification.createMany({ data: Array.from({ length: 11 }, (_, i) => ({ userId: user.id, type: "SECURITY" as const, title: `n${i}`, body: "x" })) });
    const first = await listNotifications(user, { limit: 5 });
    const second = await listNotifications(user, { limit: 5, cursor: first.nextCursor! });
    const third = await listNotifications(user, { limit: 5, cursor: second.nextCursor! });
    expect(new Set([...first.items, ...second.items, ...third.items].map((n) => n.id)).size).toBe(11);
    expect(third.nextCursor).toBeNull();
  });
});

describe("favourites", () => {
  it("only live listings can be saved; sold ones can still be removed", async () => {
    const [buyer, seller] = await Promise.all([makeUser(), makeUser("SELLER")]);
    const [live, draft] = await Promise.all([makeHorse(seller.id), makeHorse(seller.id, { status: "DRAFT" })]);
    await Promise.all([saveFavorite(buyer, { kind: "horse", id: live.id }), saveFavorite(buyer, { kind: "horse", id: live.id })]);
    expect(await failure(saveFavorite(buyer, { kind: "horse", id: draft.id }))).toBe("NOT_FOUND");
    expect(await listFavoriteIds(buyer)).toEqual({ horses: [live.id], equipment: [] });
    await db.horse.update({ where: { id: live.id }, data: { status: "SOLD", soldAt: new Date() } });
    await removeFavorite(buyer, { kind: "horse", id: live.id });
    expect((await listFavoriteIds(buyer)).horses).toEqual([]);
  });
});

describe("reports", () => {
  const details = "The photos belong to a different horse from another advert.";

  it("are counted once, can't target yourself, and close with a note", async () => {
    const [staff, buyer, seller] = await Promise.all([makeUser("ADMIN"), makeUser(), makeUser("SELLER")]);
    const horse = await makeHorse(seller.id);
    const input = { targetType: "horse", targetId: horse.id, reason: "FRAUD", details };
    expect(await failure(fileReport(seller, input))).toBe("VALIDATION");
    await fileReport(buyer, input);
    await fileReport(buyer, input);
    const reports = await db.report.findMany({ where: { reporterId: buyer.id } });
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({ horseId: horse.id, reportedUserId: seller.id });

    const decide = (status: string, note?: string) => updateReportStatus(staff, { reportId: reports[0].id, status, note });
    expect(await failure(decide("RESOLVED"))).toBe("VALIDATION");
    const results = await Promise.all([failure(decide("RESOLVED", "Advert removed and seller warned.")), failure(decide("DISMISSED", "Nothing wrong was found here."))]);
    expect(results.sort()).toEqual(["CONFLICT", "no error"]);
    expect(await db.notification.count({ where: { userId: buyer.id, type: "REPORT_REVIEWED" } })).toBe(1);
  });
});
