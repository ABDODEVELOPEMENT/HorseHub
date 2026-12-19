import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { contract, type Contract } from "@/server/api/contract";
import { openApiDocument } from "@/server/api/openapi";
import type { Actor } from "@/server/authz";
import { notify } from "@/server/services/notifications";
import { POLICIES } from "@/server/services/rate-limit";
import { makeEquipment, makeHorse, makeUser, SUSPENDED } from "../support/factory";
import { signInAs } from "../support/session";

/** Calls the real route files, with real HTTP requests and responses but without a network. */
type Handler = (request: Request, context: { params: Promise<Record<string, unknown>> }) => Promise<Response>;
const files = import.meta.glob<Record<string, Handler>>("../../src/app/api/v1/**/route.ts", { eager: true });
const ROOT = "../../src/app/api/v1";
const fileOf = (path: string) => `${ROOT}${path.replace(/\{(\w+)\}/g, "[$1]")}/route.ts`;

const ORIGIN = "http://localhost:3000";
type Options = { params?: Record<string, string>; query?: string; body?: unknown; headers?: Record<string, string>; signal?: AbortSignal };

async function call(c: Contract, { params = {}, query = "", body, headers = {}, signal }: Options = {}) {
  const path = c.path.replace(/\{(\w+)\}/g, (_, key) => encodeURIComponent(params[key] ?? "missing"));
  const request = new Request(`${ORIGIN}/api/v1${path}${query}`, {
    method: c.method,
    signal,
    headers: {
      host: "localhost:3000",
      "x-forwarded-for": "203.0.113.20",
      ...(c.method === "GET" ? {} : { origin: ORIGIN }),
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...headers,
    },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  return files[fileOf(c.path)][c.method](request, { params: Promise.resolve(params) });
}

/** Calls an endpoint and checks the answer against its contract. A field the contract doesn't name is an error too. */
async function ok(c: Contract, options: Options = {}, status = 200) {
  const response = await call(c, options);
  const json = await response.json();
  expect(response.status, JSON.stringify(json)).toBe(status);
  expect(c.response!.parse(json.data)).toEqual(json.data);
  if (c.paging === "page") expect(json.meta.page).toEqual({ number: expect.any(Number), size: 12, count: expect.any(Number), total: expect.any(Number) });
  if (c.paging === "cursor") expect(json.meta).toHaveProperty("nextCursor");
  return json;
}
const errorCode = async (response: Response) => (await response.json()).error.code;

let buyer: Actor, seller: Actor;
beforeEach(async () => {
  await db.rateLimit.deleteMany();
  [buyer, seller] = await Promise.all([makeUser("BUYER"), makeUser("SELLER")]);
});

const all = Object.entries(contract) as [string, Contract][];
const ID = "c000000000000000000000000";
const params = { id: ID, kind: "horse", slug: "some-slug" };

describe("every endpoint", () => {
  it("has a contract, and every contract has a route file", () => {
    const declared = all.map(([, c]) => `${c.method} ${fileOf(c.path)}`).sort();
    const implemented = Object.entries(files)
      .filter(([file]) => !file.includes("[...missing]"))
      .flatMap(([file, module]) => Object.keys(module).filter((k) => /^[A-Z]+$/.test(k)).map((method) => `${method} ${file}`))
      .sort();
    expect(implemented).toEqual(declared);
  });

  it.each(all.filter(([, c]) => c.access !== "public" && c.access !== "optional"))("%s needs a sign-in", async (_, c) => {
    const response = await call(c, { params, body: c.body ? {} : undefined });
    expect(response.status).toBe(401);
    expect(await errorCode(response)).toBe("UNAUTHENTICATED");
    signInAs(await makeUser("BUYER", SUSPENDED)); // a session that is still open after a suspension
    expect((await call(c, { params, body: c.body ? {} : undefined })).status).toBe(401);
  });

  it.each(all.filter(([, c]) => c.method !== "GET"))("%s refuses requests from other sites", async (_, c) => {
    signInAs(buyer);
    const foreign: Record<string, string>[] = [{ origin: "https://evil.test" }, { origin: "null" }, { origin: "", "sec-fetch-site": "cross-site" }, { origin: "", "sec-fetch-site": "same-site" }];
    for (const headers of foreign) expect((await call(c, { params, headers, body: c.body ? {} : undefined })).status).toBe(403);
  });

  it("is described by the OpenAPI document", async () => {
    const document = await (await call(contract.getOpenApi)).json();
    expect(document).toEqual(JSON.parse(JSON.stringify(openApiDocument())));
    for (const [, c] of all) expect(document.paths[c.path]?.[c.method.toLowerCase()], c.path).toMatchObject({ summary: c.summary });
  });
});

describe("marketplace", () => {
  it("lists and shows horses without private fields", async () => {
    const horse = await makeHorse(seller.id, { name: "Api Star", microchip: "276000000000001", ueln: "SECRET-UELN", passportNumber: "SECRET-PASS", disciplines: ["dressage"] });
    const list = await ok(contract.listHorses, { query: "?q=api%20star&breed=hanoverian&sort=newest" });
    expect(list.data).toHaveLength(1);
    const detail = await ok(contract.getHorse, { params: { slug: horse.slug } });
    expect(JSON.stringify([list, detail])).not.toMatch(new RegExp(`SECRET|276000000000001|${seller.email}`));
    expect(detail.data.url).toMatch(/^http.*\/horses\//);
  });

  it("lists and shows equipment", async () => {
    const item = await makeEquipment(seller.id, { title: "Api saddle" });
    expect((await ok(contract.listEquipment, { query: "?q=api" })).meta.page.total).toBe(1);
    await ok(contract.getEquipment, { params: { slug: item.slug } });
  });

  it("hides drafts and listings of suspended sellers", async () => {
    const draft = await makeHorse(seller.id, { status: "DRAFT" });
    const hidden = await makeHorse((await makeUser("SELLER", SUSPENDED)).id);
    for (const { slug } of [draft, hidden]) expect((await call(contract.getHorse, { params: { slug } })).status).toBe(404);
  });

  it("names the fields that are wrong", async () => {
    const response = await call(contract.listHorses, { query: "?gender=unicorn&page=0" });
    expect(response.status).toBe(422);
    expect((await response.json()).error).toMatchObject({
      code: "VALIDATION",
      details: { gender: expect.any(String), page: expect.any(String) },
      requestId: response.headers.get("x-request-id"),
    });
  });
});

describe("member", () => {
  it("answers signed-out visitors without counting them", async () => {
    expect((await ok(contract.getMe)).data.signedIn).toBe(false);
    expect(await db.rateLimit.count()).toBe(0);
  });

  it("saves and removes a favourite", async () => {
    signInAs(buyer);
    const target = { kind: "horse", id: (await makeHorse(seller.id)).id };
    await ok(contract.saveFavorite, { params: target });
    expect((await ok(contract.getMe)).data.favorites.horses).toEqual([target.id]);
    await ok(contract.removeFavorite, { params: target });
    expect((await ok(contract.getMe)).data.favorites.horses).toEqual([]);
    expect((await call(contract.saveFavorite, { params: { kind: "user", id: target.id } })).status).toBe(404);
  });
});

describe("messages and notifications", () => {
  async function conversation() {
    const horse = await makeHorse(seller.id);
    return (await db.conversation.create({ data: { horseId: horse.id, buyerId: buyer.id, sellerId: seller.id } })).id;
  }

  it("send, list, count and read", async () => {
    const id = await conversation();
    signInAs(buyer);
    const sent = await ok(contract.sendMessage, { params: { id }, body: { body: "Hello through the API", clientId: randomUUID() } }, 201);
    expect(sent.data).toMatchObject({ mine: true, status: "sent" });
    signInAs(seller);
    expect((await ok(contract.getMe)).data.unread.messages).toBe(1);
    expect((await ok(contract.listConversations, { query: "?filter=unread" })).data).toMatchObject([{ id, role: "seller", unread: 1 }]);
    expect((await ok(contract.listMessages, { params: { id } })).data).toMatchObject([{ mine: false, clientId: null }]);
    expect((await ok(contract.markConversationRead, { params: { id } })).data.updated).toBe(1);
  });

  it("stay closed to other members", async () => {
    const id = await conversation();
    signInAs(await makeUser("ADMIN"));
    expect((await call(contract.listMessages, { params: { id } })).status).toBe(404);
    expect((await call(contract.sendMessage, { params: { id }, body: { body: "Let me in" } })).status).toBe(404);
  });

  it("notifications list and clear", async () => {
    await notify({ userId: buyer.id, type: "SECURITY", title: "Hello", body: "World" });
    signInAs(buyer);
    expect((await ok(contract.listNotifications)).data).toHaveLength(1);
    expect((await ok(contract.markNotificationsRead, { body: {} })).data).toEqual({ updated: 1, unread: 0 });
  });
});

describe("request handling", () => {
  it("rejects bodies that are too large, not JSON, or labelled as something else", async () => {
    signInAs(buyer);
    const send = async (body: string, headers = {}) => {
      const response = await call(contract.markNotificationsRead, { body, headers });
      return [response.status, (await response.json()).error.message];
    };
    expect(await send(`"${"x".repeat(70_000)}"`)).toEqual([422, "The request body is too large."]);
    expect(await send("{oops")).toEqual([422, "The request body is not valid JSON."]);
    expect(await send("{}", { "content-type": "text/plain" })).toEqual([422, "Send the request body as application/json."]);
  });

  it("limits requests and says when to come back", async () => {
    const c = contract.getOpenApi;
    await call(c);
    await db.rateLimit.updateMany({ where: { key: { startsWith: "api:ip" } }, data: { count: POLICIES["api:ip"].limit } });
    const response = await call(c);
    expect(response.status).toBe(429);
    expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await call(c, { headers: { "x-forwarded-for": "203.0.113.21" } })).status).toBe(200);
    // A made-up first entry doesn't give a client a fresh limit.
    expect((await call(c, { headers: { "x-forwarded-for": "1.2.3.4, 203.0.113.20" } })).status).toBe(429);
  });

  it("answers unknown paths in the API's own format", async () => {
    const response = await files[`${ROOT}/[...missing]/route.ts`].GET(new Request(`${ORIGIN}/api/v1/nope`), { params: Promise.resolve({}) });
    expect(response.status).toBe(404);
    expect(await errorCode(response)).toBe("NOT_FOUND");
  });
});

describe("event stream", () => {
  function reader(response: Response) {
    const source = response.body!.getReader();
    const decoder = new TextDecoder();
    let text = "";
    return {
      async until(needle: string) {
        while (!text.includes(needle)) {
          const { done, value } = await source.read();
          if (done) throw new Error(`Stream ended before "${needle}": ${text}`);
          text += decoder.decode(value);
        }
        return text;
      },
      async ended() {
        while (!(await source.read()).done);
        return true;
      },
    };
  }

  it("delivers a message event, marks it delivered, and ends on suspension", async () => {
    const horse = await makeHorse(seller.id);
    const { id } = await db.conversation.create({ data: { horseId: horse.id, buyerId: buyer.id, sellerId: seller.id } });
    const { sendMessage } = await import("@/server/services/messaging");
    const { suspendMember } = await import("@/server/services/members");

    signInAs(seller);
    const response = await call(contract.streamEvents);
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    const stream = reader(response);
    await stream.until("event: resync");
    const sent = await sendMessage(buyer, id, { body: "Are you there? Private text." });
    const text = await stream.until("event: message.created");
    expect(text).toContain(sent.id);
    expect(text).not.toContain("Private text");
    await expect.poll(async () => (await db.message.findUniqueOrThrow({ where: { id: sent.id } })).deliveredAt).not.toBeNull();
    await suspendMember(await makeUser("ADMIN"), { userId: seller.id, reason: "Ended while a page was open." });
    await stream.until("event: session.ended");
    expect(await stream.ended()).toBe(true);
  });

  it("allows ten per member and frees the place when a page closes", async () => {
    signInAs(buyer);
    const pages = Array.from({ length: 10 }, () => new AbortController());
    for (const p of pages) expect((await call(contract.streamEvents, { signal: p.signal })).status).toBe(200);
    expect((await call(contract.streamEvents)).status).toBe(429);
    pages[0].abort();
    const again = new AbortController();
    expect((await call(contract.streamEvents, { signal: again.signal })).status).toBe(200);
    [...pages, again].forEach((p) => p.abort());
  });
});
