import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { searchEquipment } from "@/lib/data/equipment";
import { searchHorses } from "@/lib/data/horses";
import type { Actor } from "@/server/authz";
import * as equipment from "@/server/services/equipment-listings";
import * as horses from "@/server/services/horse-listings";
import { approveListing, sendBackListing } from "@/server/services/moderation";
import { failure, makeEquipment, makeHorse, makeUser } from "../support/factory";

/** The whole path of a listing: draft, photo, review, live, sold. Once for horses and once for equipment. */
let seller: Actor, rival: Actor, staff: Actor;
beforeEach(async () => {
  [seller, rival, staff] = await Promise.all([makeUser("SELLER"), makeUser("SELLER"), makeUser("ADMIN")]);
});

const REASON = "Please add a photo that shows the whole horse.";

async function horseForm(extra = {}) {
  const [breed, country, discipline] = await Promise.all([db.breed.findFirstOrThrow(), db.country.findFirstOrThrow(), db.discipline.findFirstOrThrow()]);
  return {
    name: "Workflow Star", headline: "Calm and bold", description: "A calm, honest mare with three good gaits. ".repeat(4), breedId: breed.id, countryId: country.id, city: "Verden", stableId: "",
    gender: "MARE", birthDate: "2017-05-02", heightCm: "168", color: "Bay", trainingLevel: "NOVICE", disciplineIds: [discipline.id], price: "25000", priceOnRequest: false, currency: "GBP",
    sire: "", dam: "", damSire: "", studbook: "", ueln: "", microchip: "", passportNumber: "", ...extra,
  };
}
async function equipmentForm(extra = {}) {
  const country = await db.country.findFirstOrThrow();
  return {
    title: "Workflow dressage saddle", description: "Well kept dressage saddle with a medium wide tree. ".repeat(3), category: "SADDLES", condition: "GOOD", brand: "Passier", size: "17.5 in",
    countryId: country.id, city: "Lyon", price: "1800", currency: "EUR", disciplineIds: [], ...extra,
  };
}

describe("horse listings", () => {
  it("go from draft to live to sold", async () => {
    const { id } = await horses.createHorseListing(seller, await horseForm());
    expect(await failure(horses.submitHorseListing(seller, id))).toBe("CONFLICT"); // no photo yet
    await db.horseMedia.create({ data: { horseId: id, type: "IMAGE", url: "/images/horses/black-trot-dust.jpg", alt: "Photo", width: 1600, height: 900 } });
    expect(await horses.submitHorseListing(seller, id)).toMatchObject({ live: false });
    expect((await searchHorses({ q: "Workflow" })).total).toBe(0);

    const { change } = await approveListing(staff, "horse", id);
    const horse = await db.horse.findUniqueOrThrow({ where: { id } });
    expect(change).toEqual({ kind: "horse", slug: horse.slug, statuses: ["ACTIVE"] });
    expect(horse).toMatchObject({ status: "ACTIVE", priceAmount: 2_500_000, priceEur: 2_941_176, publishedAt: expect.any(Date) });
    expect((await searchHorses({ q: "Workflow" })).items.map((h) => h.id)).toEqual([id]);
    expect(await db.notification.findFirst({ where: { userId: seller.id } })).toMatchObject({ type: "LISTING_APPROVED", href: `/horses/${horse.slug}` });
    expect(await db.auditEvent.count({ where: { action: "listing.approved", actorId: staff.id, targetId: id } })).toBe(1);
    expect(await db.job.count({ where: { type: "email.send", payload: { path: ["to"], equals: seller.email } } })).toBe(1);

    await horses.updateHorseListing(seller, id, await horseForm({ name: "Renamed Star" }));
    expect((await db.horse.findUniqueOrThrow({ where: { id } })).slug).toBe(horse.slug); // shared links keep working
    await horses.moveHorseListing(seller, id, "sold");
    expect(await failure(horses.moveHorseListing(seller, id, "sold"))).toBe("CONFLICT");
    expect((await searchHorses({ q: "Renamed" })).total).toBe(0);
  });

  it("publish straight away for verified sellers", async () => {
    const verified = await makeUser("SELLER", { verificationStatus: "VERIFIED", verifiedAt: new Date() });
    const horse = await makeHorse(verified.id, { status: "DRAFT", publishedAt: null });
    expect(await horses.submitHorseListing(verified, horse.id)).toMatchObject({ live: true });
  });

  it("can't be read, changed or deleted by another seller", async () => {
    const horse = await makeHorse(seller.id);
    const media = await db.horseMedia.findFirstOrThrow({ where: { horseId: horse.id } });
    const form = await horseForm();
    const attempts = [
      horses.updateHorseListing(rival, horse.id, form), horses.deleteHorseListing(rival, horse.id), horses.moveHorseListing(rival, horse.id, "archive"),
      horses.submitHorseListing(rival, horse.id), horses.saveHotspots(rival, horse.id, []), horses.prepareHorseUpload(rival, horse.id, { mime: "image/jpeg", size: 1000 }),
      horses.removeHorseMedia(rival, media.id), horses.describeHorseMedia(rival, media.id, "Taken over"), horses.moveHorseMedia(rival, media.id, "cover"),
    ];
    expect(await Promise.all(attempts.map(failure))).toEqual(Array(attempts.length).fill("NOT_FOUND"));
    expect(await horses.startFeaturedCheckout(rival, horse.id)).toBeNull();
    expect(await db.horse.findUniqueOrThrow({ where: { id: horse.id } })).toMatchObject({ name: "Testhorse", status: "ACTIVE" });
  });

  it("reject input that isn't what the form sends", async () => {
    const horse = await makeHorse(seller.id);
    const bad = [{ contains: "" }, null, "x' OR 1=1 --", ["c0"], undefined];
    expect(await Promise.all(bad.map((id) => failure(horses.deleteHorseListing(seller, id))))).toEqual(Array(bad.length).fill("NOT_FOUND"));
    expect(await failure(horses.moveHorseListing(seller, horse.id, "__proto__"))).toBe("VALIDATION");
    expect(await failure(horses.prepareHorseUpload(seller, horse.id, { mime: "text/html", size: 10 }))).toBe("VALIDATION");
    expect(await failure(horses.attachHorseMedia(seller, horse.id, { url: "https://evil.test/x.jpg", publicId: null, mime: "image/jpeg", width: 2000, height: 1000, durationSec: null }))).toBe("VALIDATION");
    expect(await failure(horses.createHorseListing(seller, await horseForm({ stableId: "c000000000000000000000000" })))).toBe("VALIDATION");
    const { id } = await horses.createHorseListing(seller, { ...(await horseForm()), status: "ACTIVE", sellerId: rival.id, featuredUntil: "2099-01-01" });
    expect(await db.horse.findUniqueOrThrow({ where: { id } })).toMatchObject({ status: "DRAFT", sellerId: seller.id, featuredUntil: null });
  });

  it("respect the plan's number of active listings", async () => {
    await makeHorse(seller.id);
    const limit = (await import("@/lib/plans")).getPlan("FREE").limits.activeListings!;
    for (let i = 1; i < limit; i++) await makeHorse(seller.id);
    const draft = await makeHorse(seller.id, { status: "DRAFT", publishedAt: null });
    expect(await failure(horses.submitHorseListing(seller, draft.id))).toBe("CONFLICT");
  });

  it("keep a photo once submitted, and reorder the rest", async () => {
    const horse = await makeHorse(seller.id);
    const first = await db.horseMedia.findFirstOrThrow({ where: { horseId: horse.id } });
    expect(await failure(horses.removeHorseMedia(seller, first.id))).toBe("CONFLICT");
    const second = await db.horseMedia.create({ data: { horseId: horse.id, type: "IMAGE", url: "/images/horses/b.jpg", alt: "Second", width: 1600, height: 900, position: 1 } });
    await horses.moveHorseMedia(seller, second.id, "cover");
    const order = await db.horseMedia.findMany({ where: { horseId: horse.id }, orderBy: { position: "asc" }, select: { id: true } });
    expect(order.map((m) => m.id)).toEqual([second.id, first.id]);
  });
});

describe("equipment listings", () => {
  it("go from draft through a request for changes to live, sold and deleted", async () => {
    const { id } = await equipment.createEquipment(seller, await equipmentForm());
    expect(await failure(equipment.submitEquipment(seller, id))).toBe("CONFLICT");
    await db.equipmentMedia.create({ data: { equipmentId: id, url: "/images/equipment/jumping-saddle.jpg", alt: "Photo", width: 1600, height: 900 } });
    await equipment.submitEquipment(seller, id);
    await sendBackListing(staff, "equipment", id, REASON, "CHANGES_REQUESTED");
    expect(await db.equipment.findUniqueOrThrow({ where: { id } })).toMatchObject({ status: "REJECTED", rejectionReason: REASON });
    expect(await db.notification.findFirst({ where: { userId: seller.id } })).toMatchObject({ type: "LISTING_CHANGES_REQUESTED", body: REASON });

    await equipment.updateEquipment(seller, id, await equipmentForm({ price: "1500" }));
    await equipment.submitEquipment(seller, id);
    await approveListing(staff, "equipment", id);
    const found = await searchEquipment({ q: "passier saddle", category: "saddles", priceMax: 1500 });
    expect(found.items.map((e) => e.id)).toEqual([id]);
    await equipment.moveEquipmentStatus(seller, id, "sold");
    await equipment.deleteEquipment(seller, id);
    expect(await db.equipment.count({ where: { id } })).toBe(0);
    expect(await db.listingReview.count({ where: { equipmentId: id } })).toBe(0);
  });

  it("can't be changed by another seller", async () => {
    const item = await makeEquipment(seller.id);
    const media = await db.equipmentMedia.findFirstOrThrow({ where: { equipmentId: item.id } });
    const attempts = [
      equipment.updateEquipment(rival, item.id, await equipmentForm()), equipment.deleteEquipment(rival, item.id), equipment.moveEquipmentStatus(rival, item.id, "archive"),
      equipment.submitEquipment(rival, item.id), equipment.prepareEquipmentUpload(rival, item.id, { mime: "image/jpeg", size: 1000 }),
      equipment.removeEquipmentPhoto(rival, media.id), equipment.describeEquipmentPhoto(rival, media.id, "Taken over"), equipment.moveEquipmentPhoto(rival, media.id, "cover"),
    ];
    expect(await Promise.all(attempts.map(failure))).toEqual(Array(attempts.length).fill("NOT_FOUND"));
  });

  it("take photos only", async () => {
    const item = await makeEquipment(seller.id);
    expect(await failure(equipment.prepareEquipmentUpload(seller, item.id, { mime: "video/mp4", size: 1000 }))).toBe("VALIDATION");
  });
});

describe("moderation", () => {
  it("lets only one of two reviewers decide", async () => {
    const horse = await makeHorse(seller.id, { status: "PENDING_REVIEW", publishedAt: null });
    const results = await Promise.all([failure(approveListing(staff, "horse", horse.id)), failure(sendBackListing(staff, "horse", horse.id, REASON, "CHANGES_REQUESTED"))]);
    expect(results.sort()).toEqual(["CONFLICT", "no error"]);
    expect(await db.listingReview.count({ where: { horseId: horse.id } })).toBe(1);
    expect(await db.notification.count({ where: { userId: seller.id } })).toBe(1);
  });

  it("needs a photo to approve and a reason to send back", async () => {
    const bare = await makeHorse(seller.id, { status: "PENDING_REVIEW", photo: false });
    expect(await failure(approveListing(staff, "horse", bare.id))).toBe("CONFLICT");
    expect(await failure(sendBackListing(staff, "horse", bare.id, "no", "CHANGES_REQUESTED"))).toBe("VALIDATION");
  });

  it("takes a live listing offline", async () => {
    const horse = await makeHorse(seller.id, { name: "Offline Soon" });
    const { change } = await sendBackListing(staff, "horse", horse.id, REASON, "UNPUBLISHED");
    expect(change.statuses).toEqual(["ACTIVE"]);
    expect((await searchHorses({ q: "Offline" })).total).toBe(0);
  });
});
