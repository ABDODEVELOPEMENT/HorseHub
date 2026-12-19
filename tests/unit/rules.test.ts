import { describe, expect, it } from "vitest";
import { fromEurMinor, toEurMinor } from "@/lib/currency";
import { CURRENCIES } from "@/lib/domain";
import { safePath } from "@/lib/safe-path";
import { filtersToQuery, parseHorseFilters } from "@/lib/search-params";
import { searchTerms } from "@/lib/search-terms";
import { describeDevice } from "@/lib/user-agent";
import { authorize, can, type Actor, type Permission, type Role } from "@/server/authz";
import { checkEnv } from "@/server/env";
import { detectMime } from "@/server/file-signature";
import { clientIp, contextFrom } from "@/server/http/client-info";
import { applySellerMove, assertPhotoCanGo, canSubmit, mediaProblem, reorder, submissionOutcome, type ListingStatus, type SellerMove } from "@/server/services/listing-rules";

describe("permissions", () => {
  const EVERYONE: Role[] = ["BUYER", "SELLER", "ADMIN"];
  it.each<[Permission, Role[]]>([
    ["message:send", EVERYONE], ["favorite:manage", EVERYONE], ["report:file", EVERYONE], ["account:manage", EVERYONE],
    ["listing:manage", ["SELLER", "ADMIN"]],
    ["listing:moderate", ["ADMIN"]], ["member:manage", ["ADMIN"]], ["report:handle", ["ADMIN"]], ["audit:read", ["ADMIN"]], ["system:read", ["ADMIN"]],
  ])("%s: %j", (permission, roles) => {
    for (const role of EVERYONE) expect(can({ role }, permission)).toBe(roles.includes(role));
    expect(can(null, permission)).toBe(false);
    expect(can({ role: "ROOT" as Role }, permission)).toBe(false);
  });

  it("tells a missing sign-in from a missing permission", () => {
    expect(() => authorize(null, "audit:read")).toThrow(expect.objectContaining({ code: "UNAUTHENTICATED" }));
    expect(() => authorize({ role: "SELLER" } as Actor, "audit:read")).toThrow(expect.objectContaining({ code: "FORBIDDEN" }));
  });
});

describe("return address after signing in", () => {
  it.each(["/dashboard", "/horses?q=a#b", "/a//b"])("keeps %s", (p) => expect(safePath(p)).toBe(p));
  it.each([["//evil.test"], ["/\\evil.test"], ["/\t/evil.test"], ["https://evil.test"], ["javascript:alert(1)"], ["/..//evil.test"], [""], [null], [["/x"]], ["dashboard"]])("drops %j", (p) =>
    expect(safePath(p)).toBeNull());
});

describe("file signatures", () => {
  const bytes = (start: number[] | string, total = 16) => Uint8Array.from({ length: total }, (_, i) => (typeof start === "string" ? start.charCodeAt(i) || 0 : (start[i] ?? 0)));
  it.each<[string, Uint8Array, string | null]>([
    ["jpeg", bytes([0xff, 0xd8, 0xff, 0xe0]), "image/jpeg"],
    ["png", bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), "image/png"],
    ["webp", bytes("RIFF0000WEBP"), "image/webp"],
    ["avif", bytes("0000ftypavif"), "image/avif"],
    ["mp4", bytes("0000ftypisom"), "video/mp4"],
    ["mov", bytes("0000ftypqt  "), "video/quicktime"],
    ["webm", bytes([0x1a, 0x45, 0xdf, 0xa3]), "video/webm"],
    ["svg", bytes("<svg onload=alert(1)>"), null],
    ["html", bytes("<!doctype html><script>"), null],
    ["wav in RIFF", bytes("RIFF0000WAVE"), null],
    ["heic", bytes("0000ftypheic"), null],
    ["too short", bytes([0xff, 0xd8, 0xff], 3), null],
  ])("%s", (_, data, mime) => expect(detectMime(data)).toBe(mime));
});

describe("client address and request id", () => {
  const from = (chain?: string) => clientIp(new Headers(chain ? { "x-forwarded-for": chain } : {}));
  it("trusts only what our own proxy added", () => {
    expect(from("6.6.6.6, 203.0.113.5")).toBe("203.0.113.5");
    expect(from("203.0.113.5")).toBe("203.0.113.5");
    expect(from()).toBeNull();
  });
  it("accepts a sane request id and replaces anything else", () => {
    expect(contextFrom(new Headers({ "x-request-id": "abc-12345" })).requestId).toBe("abc-12345");
    expect(contextFrom(new Headers({ "x-request-id": 'x" injected="1' })).requestId).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe("listing rules", () => {
  const ALL: ListingStatus[] = ["DRAFT", "PENDING_REVIEW", "ACTIVE", "SOLD", "REJECTED", "ARCHIVED"];
  const allowedFrom = (move: SellerMove) =>
    ALL.filter((status) => {
      try {
        return !!applySellerMove(status, move, "listing");
      } catch {
        return false;
      }
    });

  it("sellers can't publish by themselves", () => {
    expect(allowedFrom("sold")).toEqual(["ACTIVE"]);
    expect(allowedFrom("restore")).toEqual(["ARCHIVED"]);
    expect(allowedFrom("archive")).not.toContain("ARCHIVED");
    expect(applySellerMove("ARCHIVED", "restore", "listing")).toBe("DRAFT");
    expect(ALL.filter(canSubmit)).toEqual(["DRAFT", "REJECTED"]);
    expect(submissionOutcome(false, null).status).toBe("PENDING_REVIEW");
  });

  it("keeps the first publication date", () => {
    const first = new Date("2025-01-01");
    expect(submissionOutcome(true, first)).toMatchObject({ status: "ACTIVE", publishedAt: first });
  });

  it("reorders photos", () => {
    expect(reorder(["a", "b", "c"], "c", "cover")).toEqual(["c", "a", "b"]);
    expect(reorder(["a", "b", "c"], "a", "earlier")).toEqual(["a", "b", "c"]);
    expect(reorder(["a", "b", "c"], "a", "later")).toEqual(["b", "a", "c"]);
    expect(reorder(["a", "b"], "x", "cover")).toEqual(["a", "b"]);
  });

  it("protects the last photo of a submitted listing", () => {
    expect(() => assertPhotoCanGo("ACTIVE", 1, "item")).toThrow();
    expect(() => assertPhotoCanGo("DRAFT", 1, "item")).not.toThrow();
  });

  it("checks measurements", () => {
    expect(mediaProblem("IMAGE", { width: 300, height: 200, durationSec: null })).toContain("px");
    expect(mediaProblem("IMAGE", { width: 3000, height: 2000, durationSec: null })).toBeNull();
    expect(mediaProblem("VIDEO", { width: 1, height: 1, durationSec: 601 })).toContain("10 minutes");
  });
});

describe("environment", () => {
  const good = { NODE_ENV: "production", DATABASE_URL: "postgresql://localhost/x", AUTH_SECRET: "x".repeat(32), NEXT_PUBLIC_SITE_URL: "https://horsehub.test" };

  it("accepts a minimal production setup and names what is switched off", () => {
    const report = checkEnv(good);
    expect(report.errors).toEqual([]);
    expect(report.warnings).toHaveLength(3);
  });

  it.each<[string, Record<string, string | undefined>, string]>([
    ["no database", { DATABASE_URL: undefined }, "DATABASE_URL"],
    ["another database", { DATABASE_URL: "mysql://x" }, "DATABASE_URL"],
    ["a short secret", { AUTH_SECRET: "short" }, "AUTH_SECRET"],
    ["half of Cloudinary", { CLOUDINARY_API_KEY: "x" }, "Cloudinary"],
    ["Stripe without webhook secret", { STRIPE_SECRET_KEY: "x" }, "STRIPE_WEBHOOK_SECRET"],
    ["email without sender", { RESEND_API_KEY: "x" }, "EMAIL_FROM"],
    ["no public address", { NEXT_PUBLIC_SITE_URL: " " }, "NEXT_PUBLIC_SITE_URL"],
    ["a weak metrics token", { METRICS_TOKEN: "abc" }, "METRICS_TOKEN"],
  ])("refuses %s", (_, change, name) => expect(checkEnv({ ...good, ...change }).errors.join()).toContain(name));

  it("never repeats a value in its messages", () => expect(checkEnv({ ...good, AUTH_SECRET: "hunter2" }).errors.join()).not.toContain("hunter2"));
});

describe("search text and filters", () => {
  it("splits into harmless words", () => {
    expect(searchTerms("Grand-Prix, 17.5in & !x:*")).toEqual(["grand", "prix", "17", "5in", "x"]);
    expect(searchTerms("حصان عربي")).toHaveLength(2);
    expect(searchTerms(" ' \" ; ")).toEqual([]);
    expect(searchTerms("a ".repeat(50))).toHaveLength(8);
  });

  it("round-trips through the address bar and drops what makes no sense", () => {
    const filters = parseHorseFilters({ q: " bay mare ", breed: "Hanoverian", priceMin: "1000", page: "2", junk: "1" });
    expect(filters).toEqual({ q: "bay mare", breed: "hanoverian", priceMin: 1000, page: 2 });
    expect(parseHorseFilters(Object.fromEntries(new URLSearchParams(filtersToQuery(filters))))).toEqual(filters);
    expect(filtersToQuery(filters, { page: undefined, q: undefined })).toBe("?breed=hanoverian&priceMin=1000");
    expect(parseHorseFilters({ q: ["aurora", "x"], page: "-1", priceMin: "1e99", gender: "__proto__", sort: "constructor", breed: "../../etc" })).toEqual({ q: "aurora" });
  });

  it.each(CURRENCIES)("%s converts to EUR and back within rounding", (c) => expect(Math.abs(fromEurMinor(toEurMinor(1_234_567, c), c) - 1_234_567)).toBeLessThanOrEqual(3));
});

it("names a device", () => {
  expect(describeDevice("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36 Edg/140.0")).toBe("Edge on Windows");
  expect(describeDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605 Version/18.0 Mobile Safari/604.1")).toBe("Safari on iPhone");
  expect(describeDevice(null)).toBe("Unknown device");
});
