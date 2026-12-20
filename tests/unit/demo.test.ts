import { describe, expect, it } from "vitest";
import { demoMode, isDemoBuild } from "@/lib/demo";

describe("demo mode", () => {
  it("is chosen on Vercel when there is no database", () => {
    expect(isDemoBuild({ VERCEL: "1" })).toBe(true);
    expect(isDemoBuild({ VERCEL: "1", DATABASE_URL: "" })).toBe(true);
  });
  it("never replaces a configured database on Vercel", () => expect(isDemoBuild({ VERCEL: "1", DATABASE_URL: "postgresql://localhost/x" })).toBe(false));
  it("does not hide a missing database anywhere else", () => expect(isDemoBuild({})).toBe(false));
  it("can be asked for, for example to try it locally", () => expect(isDemoBuild({ HORSEHUB_DEMO: "1", DATABASE_URL: "postgresql://localhost/x" })).toBe(true));
  it("is off in a normal build", () => expect(demoMode).toBe(false));
});
