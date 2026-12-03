import { describe, expect, it } from "vitest";
import { languageTotal, topLanguages } from "../lib/languages.js";
import { shortName } from "../lib/format.js";

describe("languageTotal", () => {
  it("sums positive byte counts", () => {
    expect(languageTotal({ CSS: 100, HTML: 50 })).toBe(150);
  });

  it("ignores zero and negative values", () => {
    expect(languageTotal({ CSS: 100, HTML: 0, Bad: -5 })).toBe(100);
  });

  it("returns zero for an empty map", () => {
    expect(languageTotal({})).toBe(0);
  });

  it("ignores prototype-polluting keys", () => {
    expect(languageTotal({ __proto__: 100 } as Record<string, number>)).toBe(0);
    expect(languageTotal({ constructor: 100 } as Record<string, number>)).toBe(0);
    expect(languageTotal({ prototype: 100 })).toBe(0);
  });
});

describe("topLanguages", () => {
  it("sorts by bytes and computes percentages", () => {
    const shares = topLanguages({ CSS: 50, HTML: 30, JavaScript: 20 });
    expect(shares.map((share) => share.name)).toEqual([
      "CSS",
      "HTML",
      "JavaScript",
    ]);
    expect(shares[0].percent).toBeCloseTo(50, 5);
    expect(shares.reduce((total, share) => total + share.percent, 0)).toBeCloseTo(
      100,
      5,
    );
  });

  it("returns at most six entries", () => {
    const languages = Object.fromEntries(
      Array.from({ length: 8 }, (_, index) => [`Lang${index}`, 10 - index]),
    );
    expect(topLanguages(languages)).toHaveLength(6);
  });

  it("returns an empty list when there is no usable data", () => {
    expect(topLanguages({})).toEqual([]);
    expect(topLanguages({ Zero: 0 })).toEqual([]);
  });

  it("preserves percentages against the full total, not the top six", () => {
    const languages: Record<string, number> = {
      A: 50,
      B: 25,
      C: 15,
      D: 5,
      E: 3,
      F: 2,
      G: 100,
    };
    const shares = topLanguages(languages);
    expect(shares[0].name).toBe("G");
    expect(shares[0].percent).toBeCloseTo((100 / 200) * 100, 5);
  });
});

describe("shortName", () => {
  it("leaves short names alone", () => {
    expect(shortName("Jupyter Notebook")).toBe("Jupyter Notebook");
  });

  it("truncates with three dots at the limit", () => {
    const result = shortName("A very long language name", 18);
    expect(result).toBe("A very long lan...");
    expect(result).toHaveLength(18);
  });
});
