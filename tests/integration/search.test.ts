import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { searchEquipment } from "@/lib/data/equipment";
import { searchHorses } from "@/lib/data/horses";
import type { HorseFilters } from "@/lib/search-params";
import { makeEquipment, makeHorse, makeUser, SUSPENDED } from "../support/factory";

const days = (n: number) => new Date(Date.now() + n * 86_400_000);
const names = async (f: HorseFilters) => (await searchHorses(f)).items.map((h) => h.name);

beforeAll(async () => {
  const [seller, verified, suspended] = await Promise.all([
    makeUser("SELLER"),
    makeUser("SELLER", { verificationStatus: "VERIFIED", verifiedAt: new Date() }),
    makeUser("SELLER", SUSPENDED),
  ]);
  const horse = (name: string, data: Parameters<typeof makeHorse>[1]) => makeHorse(seller.id, { name, ...data });
  await Promise.all([
    horse("Aurora", { breed: "hanoverian", country: "germany", disciplines: ["dressage"], priceEur: 1_000_000, publishedAt: days(-1), heightCm: 165 }),
    horse("Córdoba", { breed: "friesian", country: "netherlands", disciplines: ["show-jumping"], priceEur: 2_000_000, publishedAt: days(-2), heightCm: 170, gender: "STALLION" }),
    horse("Bravo", { breed: "hanoverian", country: "germany", priceEur: 3_000_000, publishedAt: days(-3), description: "Grandson of the famous Aurora line.", featuredUntil: days(5) }),
    horse("Cheap Request", { breed: "friesian", priceAmount: null, priceEur: null, priceOnRequest: true, publishedAt: days(-4) }),
    horse("Expired Feature", { breed: "friesian", priceEur: 500_000, publishedAt: days(-5), featuredUntil: days(-1) }),
    makeHorse(verified.id, {
      name: "Trusted", breed: "friesian", priceEur: 4_000_000, publishedAt: days(-6), birthDate: new Date("2010-01-01"),
      media: { create: { type: "VIDEO", url: "/videos/x.mp4", alt: "Video", position: 1 } },
    }),
    makeHorse(suspended.id, { name: "Aurora Hidden" }),
    horse("Aurora Draft", { status: "DRAFT", publishedAt: null }),
    horse("Aurora Sold", { status: "SOLD", soldAt: new Date() }),
  ]);
  await Promise.all([
    makeEquipment(seller.id, { title: "Dressage saddle", brand: "Passier", publishedAt: days(-1) }),
    makeEquipment(seller.id, { title: "Winter rug", category: "RUGS", priceEur: 5_000, description: "Fits under most saddles.", publishedAt: new Date() }),
  ]);
});

describe("text", () => {
  it("ranks a name above a mention, puts promoted horses first, and only shows live ones", async () => {
    await db.horse.updateMany({ where: { name: "Bravo" }, data: { featuredUntil: null } });
    expect(await names({ q: "aurora" })).toEqual(["Aurora", "Bravo"]);
    await db.horse.updateMany({ where: { name: "Bravo" }, data: { featuredUntil: days(5) } });
    expect(await names({ q: "aurora" })).toEqual(["Bravo", "Aurora"]);
  });

  it.each(["CORDOBA", "córdoba", "cordo", "stallions"])("%s finds Córdoba: accents, case, endings and word starts", async (q) => {
    expect(await names({ q })).toEqual(["Córdoba"]);
  });

  it("covers breed, country and discipline, and needs every word", async () => {
    expect((await names({ q: "hanoverian germany" })).sort()).toEqual(["Aurora", "Bravo"]);
    expect(await names({ q: "hanoverian dressage" })).toEqual(["Aurora"]);
    expect(await names({ q: "aurora friesian" })).toEqual([]);
  });

  it.each(["!!! & | ( ) :* <->", "'; DROP TABLE \"Horse\"; --", "a\\b", "%", "_", "\u0000", "aurora & !bravo:*", "🐴", "x".repeat(80)])("survives %j", async (q) => {
    await expect(searchHorses({ q })).resolves.toBeDefined();
    expect(await db.horse.count()).toBe(9);
  });

  it("follows changes to the text and to the disciplines", async () => {
    const { id } = await db.horse.findFirstOrThrow({ where: { name: "Trusted" } });
    await db.horse.update({ where: { id }, data: { headline: "Zephyrlike", disciplines: { connect: { slug: "eventing" } } } });
    expect(await names({ q: "zephyrlike eventing" })).toEqual(["Trusted"]);
    await db.horse.update({ where: { id }, data: { headline: null, disciplines: { set: [] } } });
    expect(await names({ q: "zephyrlike" })).toEqual([]);
    expect(await names({ q: "eventing" })).toEqual([]);
  });
});

describe("filters and order", () => {
  it("featured first, then newest; an expired promotion doesn't count", async () => {
    expect(await names({})).toEqual(["Bravo", "Aurora", "Córdoba", "Cheap Request", "Expired Feature", "Trusted"]);
  });

  it("sorts by price with 'on request' last in both directions", async () => {
    expect(await names({ sort: "price-asc" })).toEqual(["Expired Feature", "Aurora", "Córdoba", "Bravo", "Trusted", "Cheap Request"]);
    expect((await names({ sort: "price-desc" })).at(-1)).toBe("Cheap Request");
  });

  it.each<[HorseFilters, string[]]>([
    [{ gender: "STALLION" }, ["Córdoba"]],
    [{ country: "netherlands" }, ["Córdoba"]],
    [{ discipline: "dressage" }, ["Aurora"]],
    [{ verified: "1" }, ["Trusted"]],
    [{ video: "1" }, ["Trusted"]],
    [{ ageMin: 12 }, ["Trusted"]],
    [{ heightMax: 166 }, ["Aurora"]],
    [{ priceMin: 10_000, priceMax: 20_000 }, ["Aurora", "Córdoba"]],
    [{ priceMax: 8_500, currency: "GBP" }, ["Aurora", "Expired Feature"]],
    [{ breed: "no-such-breed" }, []],
  ])("%o", async (filters, expected) => expect(await names(filters)).toEqual(expected));

  it("pages through everything exactly once, across the featured boundary", async () => {
    const seller = await makeUser("SELLER");
    await Promise.all(Array.from({ length: 30 }, (_, i) => makeHorse(seller.id, { breed: "arabian", name: `Paged ${i}`, publishedAt: days(-10), featuredUntil: i < 14 ? days(3) : null })));
    const pages = await Promise.all([1, 2, 3, 4].map((page) => searchHorses({ breed: "arabian", page })));
    expect(pages.map((p) => p.items.length)).toEqual([12, 12, 6, 0]);
    expect(new Set(pages.flatMap((p) => p.items.map((h) => h.id))).size).toBe(30);
    expect(pages[0]).toMatchObject({ total: 30, pageCount: 3 });
    await db.horse.deleteMany({ where: { sellerId: seller.id } });
  });
});

describe("suggestions", () => {
  it.each([["hanovarian", "Hanoverian"], ["fresian", "Friesian"], ["aurrora", "Aurora"]])("%s → %s", async (q, expected) => {
    expect((await searchHorses({ q })).suggestion).toBe(expected);
  });

  it("only appear when they help", async () => {
    expect((await searchHorses({ q: "aurora" })).suggestion).toBeNull();
    expect((await searchHorses({ q: "xqzwvk" })).suggestion).toBeNull();
    expect((await searchHorses({ q: "camarge" })).suggestion).toBeNull(); // a known breed, but no live horse has it
  });
});

it("equipment: words, ranking, category, price and suggestions", async () => {
  const titles = async (f: Parameters<typeof searchEquipment>[0]) => (await searchEquipment(f)).items.map((i) => i.title);
  expect(await titles({ q: "saddles" })).toEqual(["Dressage saddle", "Winter rug"]);
  expect(await titles({ q: "passier" })).toEqual(["Dressage saddle"]);
  expect(await titles({ category: "rugs" })).toEqual(["Winter rug"]);
  expect(await titles({ priceMax: 60 })).toEqual(["Winter rug"]);
  expect(await titles({})).toEqual(["Winter rug", "Dressage saddle"]);
  expect((await searchEquipment({ q: "pasier" })).suggestion).toBe("Passier");
});
