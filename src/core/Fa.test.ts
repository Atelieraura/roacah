import { describe, expect, it } from "vitest";
import { Fa } from "./Fa.ts";

describe("Fa", () => {
  it("converts digits in prose only when asked", () => {
    expect(Fa.n(907)).toBe("۹۰۷");
    expect(Fa.pct(0.856)).toBe("۸۶٪");
  });
  it("isolates Latin runs and keeps trailing hyphens inside", () => {
    const s = Fa.segments("واژهٔ اوستایی raocah- یعنی روشنایی");
    expect(s.filter((x) => x.lat).map((x) => x.t)).toEqual(["raocah-"]);
  });
  it("keeps multi word transliteration together and treats codes as codes", () => {
    const s = Fa.segments("hapta ~ sapta و A1 و U+10B00");
    expect(s.filter((x) => x.lat).map((x) => x.t)).toEqual(["hapta ~ sapta", "A1", "U+10B00"]);
    expect(Fa.isCode("A1")).toBe(true);
    expect(Fa.isCode("hapta")).toBe(false);
  });
});
