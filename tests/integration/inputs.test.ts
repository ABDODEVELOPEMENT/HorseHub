import { writeFile } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";
import { POST as upload } from "@/app/api/uploads/local/route";
import { POST as viewHorse } from "@/app/api/horses/[id]/view/route";
import { sendContactMessage } from "@/app/(site)/contact/actions";
import { db } from "@/lib/db";
import { createUploadTarget, isAllowedMediaUrl } from "@/lib/integrations/media-storage";
import { CONTACT_TOPICS } from "@/lib/validation/contact";
import { runAction } from "@/server/action";
import { notFound } from "@/server/errors";
import { makeEquipment, makeHorse, makeUser, SUSPENDED } from "../support/factory";
import { signInAs } from "../support/session";

// Files would land in the project's public folder; everything before that is real.
vi.mock("node:fs/promises", async (original) => ({ ...(await original<typeof import("node:fs/promises")>()), mkdir: vi.fn(), writeFile: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": "203.0.113.50", "x-request-id": "11111111-2222-4333-8444-555555555555" }) }));

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]);
const HTML = new TextEncoder().encode("<html><script>alert(document.domain)</script></html>");

function send(ownerId: string, { bytes = JPEG, type = "image/jpeg", name = "photo.jpg", scope = "horses", headers = {} as Record<string, string> } = {}) {
  const form = new FormData();
  form.set("file", new File([bytes], name, { type }));
  form.set("ownerId", ownerId);
  form.set("scope", scope);
  return upload(new Request("http://localhost:3000/api/uploads/local", { method: "POST", body: form, headers: { host: "localhost:3000", ...headers } }));
}

describe("uploads", () => {
  it("store a photo under a name of our own", async () => {
    const seller = await makeUser("SELLER");
    const horse = await makeHorse(seller.id);
    signInAs(seller);
    const response = await send(horse.id, { name: "../../evil.php" });
    expect(response.status).toBe(200);
    const { url } = (await response.json()) as { url: string };
    expect(url).toMatch(new RegExp(`^/uploads/horses/${horse.id}/[a-f0-9-]{36}\\.jpg$`));
    expect(isAllowedMediaUrl(url, null, horse.id)).toBe(true);
    expect(isAllowedMediaUrl(url, null, "anotherlisting")).toBe(false);
    expect(writeFile).toHaveBeenCalledTimes(1);
  });

  it("refuse a page that claims to be a photo, and types we don't take", async () => {
    const seller = await makeUser("SELLER");
    const horse = await makeHorse(seller.id);
    signInAs(seller);
    vi.mocked(writeFile).mockClear();
    for (const file of [{ bytes: HTML }, { bytes: HTML, type: "text/html" }, { bytes: JPEG, type: "image/svg+xml" }, { bytes: JPEG, type: "video/mp4" }]) {
      expect((await send(horse.id, file)).status).toBe(422);
    }
    expect(writeFile).not.toHaveBeenCalled();
  });

  it("refuse visitors, suspended sellers, other sites and other people's listings", async () => {
    const [seller, rival] = [await makeUser("SELLER"), await makeUser("SELLER")];
    const horse = await makeHorse(seller.id);
    const item = await makeEquipment(seller.id);
    vi.mocked(writeFile).mockClear();
    expect((await send(horse.id)).status).toBe(401);
    signInAs(rival);
    expect((await send(horse.id)).status).toBe(404);
    expect((await send(item.id, { scope: "equipment" })).status).toBe(404);
    expect((await send("../../x")).status).toBe(422);
    signInAs(seller);
    expect((await send(horse.id, { headers: { origin: "https://evil.example" } })).status).toBe(403);
    await db.user.update({ where: { id: seller.id }, data: SUSPENDED });
    expect((await send(horse.id)).status).toBe(401);
    expect(writeFile).not.toHaveBeenCalled();
  });

  it("are switched off in production without Cloudinary", async () => {
    const seller = await makeUser("SELLER");
    const horse = await makeHorse(seller.id);
    signInAs(seller);
    vi.stubEnv("NODE_ENV", "production");
    expect((await send(horse.id)).status).toBe(404);
    expect(createUploadTarget(horse.id, "IMAGE")).toBeNull();
    vi.unstubAllEnvs();
  });

  it("with Cloudinary, are signed for one listing's folder and the allowed formats", () => {
    vi.stubEnv("CLOUDINARY_CLOUD_NAME", "demo-cloud");
    vi.stubEnv("CLOUDINARY_API_KEY", "key");
    vi.stubEnv("CLOUDINARY_API_SECRET", "not-a-real-secret");
    const target = createUploadTarget("h1", "IMAGE")!;
    expect(target.fields).toMatchObject({ folder: "horsehub/horses/h1", allowed_formats: expect.stringContaining("jpg") });
    expect(target.fields.signature).toMatch(/^[a-f0-9]{40,64}$/);
    expect(JSON.stringify(target)).not.toContain("not-a-real-secret");
    const id = "horsehub/horses/h1/abc";
    expect(isAllowedMediaUrl(`https://res.cloudinary.com/demo-cloud/image/upload/v1/${id}.jpg`, id, "h1")).toBe(true);
    expect(isAllowedMediaUrl(`https://res.cloudinary.com/other-cloud/image/upload/v1/${id}.jpg`, id, "h1")).toBe(false);
    expect(isAllowedMediaUrl(`https://res.cloudinary.com/demo-cloud/image/upload/v1/${id}.jpg`, id, "h2")).toBe(false);
    vi.unstubAllEnvs();
  });
});

describe("server actions", () => {
  it("turn a known problem into a message, and an unexpected one into a reference number", async () => {
    expect(await runAction("test", async () => { throw notFound("Listing not found."); })).toEqual({ ok: false, code: "NOT_FOUND", error: "Listing not found." });
    const result = await runAction("test", async () => { throw new Error("password for db is hunter2"); });
    expect(result).toEqual({ ok: false, code: "INTERNAL", error: expect.stringMatching(/Reference [a-f0-9]{8}/) });
    expect(JSON.stringify(result)).not.toContain("hunter2");
  });

  it("let Next.js redirects through", async () => {
    const { redirect } = await import("next/navigation");
    await expect(runAction("test", async () => redirect("/login"))).rejects.toMatchObject({ digest: expect.stringContaining("NEXT_REDIRECT") });
  });
});

describe("contact form", () => {
  const message = { name: "Nora Visitor", email: "nora@example.test", topic: CONTACT_TOPICS[0], body: "I would like to know how the vet documents are checked." };

  it("stores a message, ignores bots and limits repeats", async () => {
    expect(await sendContactMessage({ ...message, company: "Bot Ltd" })).toMatchObject({ ok: true });
    expect(await db.contactMessage.count()).toBe(0);
    expect(await sendContactMessage({ ...message, email: "not an address" })).toMatchObject({ ok: false, code: "VALIDATION", fieldErrors: { email: expect.any(String) } });
    const results = [];
    for (let i = 0; i < 6; i++) results.push(await sendContactMessage(message));
    expect(results.filter((r) => r.ok)).toHaveLength(5);
    expect(results.at(-1)).toMatchObject({ ok: false, code: "RATE_LIMITED" });
    expect(await db.contactMessage.count()).toBe(5);
  });
});

describe("view counts", () => {
  const view = (id: string) => viewHorse(new Request(`http://localhost:3000/api/horses/${id}/view`, { method: "POST", headers: { host: "localhost:3000", "x-forwarded-for": "203.0.113.51" } }), { params: Promise.resolve({ id }) } as never);

  it("count live listings only, also when visitors arrive together", async () => {
    const seller = await makeUser("SELLER");
    const [live, draft] = [await makeHorse(seller.id, { status: "ACTIVE", publishedAt: new Date() }), await makeHorse(seller.id, { status: "DRAFT" })];
    await Promise.all(Array.from({ length: 5 }, () => view(live.id)));
    expect(await db.horse.findUniqueOrThrow({ where: { id: live.id }, select: { viewCount: true, dailyStats: { select: { views: true } } } })).toEqual({ viewCount: 5, dailyStats: [{ views: 5 }] });
    expect((await view(draft.id)).status).toBe(404);
    expect((await view("nope'; DROP TABLE")).status).toBe(404);
  });
});
