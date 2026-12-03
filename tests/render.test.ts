import { describe, expect, it } from "vitest";
import { renderErrorCard } from "../lib/svg/error-card.js";
import { renderSvg } from "../lib/svg/render.js";
import { sampleCard } from "./helpers.js";

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

describe("renderSvg", () => {
  const svg = renderSvg(sampleCard());

  it("renders the 840 by 384 canvas", () => {
    expect(svg).toContain(
      'width="840" height="384" viewBox="0 0 840 384"',
    );
  });

  it("renders 371 heatmap cells", () => {
    expect(count(svg, 'width="12" height="12"')).toBe(371);
  });

  it("renders all five stat tiles", () => {
    for (const label of [
      "CONTRIBUTIONS",
      "COMMITS",
      "PULL REQUESTS",
      "STARS EARNED",
      "FOLLOWERS",
    ]) {
      expect(count(svg, `>${label}</text>`)).toBe(1);
    }
  });

  it("formats numbers with thousands separators", () => {
    expect(svg).toContain(">3,186</text>");
    expect(svg).toContain(">14,297</text>");
    expect(svg).toContain(">25,469</text>");
  });

  it("renders the streak and calendar header", () => {
    expect(svg).toContain("38 DAYS STREAK");
    expect(svg).toContain(
      "LONGEST STREAK 38  &#183;  95 ACTIVE DAYS",
    );
    expect(svg).toContain("PAST 12 MONTHS");
  });

  it("pluralizes a streak of one day", () => {
    const oneDay = renderSvg(sampleCard({ currentStreak: 1 }));
    expect(oneDay).toContain("1 DAY STREAK");
  });

  it("keeps zero days plural", () => {
    const zero = renderSvg(sampleCard({ currentStreak: 0 }));
    expect(zero).toContain("0 DAYS STREAK");
  });

  it("renders language labels and percentages", () => {
    expect(svg).toContain("CSS 78.5%");
    expect(svg).toContain("HTML 21.3%");
    expect(svg).toContain("JavaScript 0.3%");
    expect(svg).toContain('clip-path="url(#langs)"');
  });

  it("renders the empty language state", () => {
    const empty = renderSvg(sampleCard({ languages: {}, languageStatus: "empty" }));
    expect(empty).toContain("No public language data");
    expect(empty).toContain("Public repositories report no code languages.");
  });

  it("renders a distinct unavailable language state", () => {
    const unavailable = renderSvg(
      sampleCard({ languages: {}, languageStatus: "unavailable" }),
    );
    expect(unavailable).toContain("Language data unavailable");
    expect(unavailable).toContain("GitHub language lookups failed.");
    expect(unavailable).not.toContain("No public language data");
  });

  it("marks partial language data in the header", () => {
    const partial = renderSvg(sampleCard({ languageStatus: "partial" }));
    expect(partial).toContain("TOP LANGUAGES BY CODE SIZE (PARTIAL)");
    expect(partial).toContain("CSS 78.5%");
  });

  it("does not leak prototype properties as language colors", () => {
    const escaped = renderSvg(
      sampleCard({ languages: { constructor: 50, toString: 50 } }),
    );
    expect(escaped).not.toContain("[object");
    expect(escaped).not.toContain("function");
    expect(escaped).toContain('fill="#3178c6"');
  });

  it("uses the fallback palette for unknown languages", () => {
    const unknown = renderSvg(sampleCard({ languages: { Brainfuck: 100 } }));
    expect(unknown).toContain('fill="#3178c6"');
    expect(unknown).toContain("Brainfuck 100.0%");
  });

  it("escapes the username", () => {
    const escaped = renderSvg(
      sampleCard({ user: 'x"><script>alert(1)</script>' }),
    );
    expect(escaped).not.toContain("<script");
    expect(escaped).toContain("&lt;script&gt;");
  });

  it("escapes language names", () => {
    const escaped = renderSvg(
      sampleCard({ languages: { '"><script>alert(1)</script>': 100 } }),
    );
    expect(escaped).not.toContain("<script");
    expect(escaped).toContain("&lt;script&gt;");
  });

  it("builds an accessible label with the real numbers", () => {
    expect(svg).toContain(
      'aria-label="GitHub stats for @mylofbit404: 3,186 contributions last year, 38 day streak, 21,549 stars"',
    );
  });

  it("keeps the animation timeline and excludes scripts", () => {
    expect(svg).toContain('dur="12s"');
    expect(svg).toContain('dur="2.00s"');
    expect(svg).toContain("<animateTransform");
    expect(svg).not.toContain("<script");
    expect(svg).not.toContain("<foreignObject");
    expect(svg).not.toContain("<image");
  });

  it("renders dashes for missing tiles", () => {
    const missing = renderSvg(
      sampleCard({
        contributions: null,
        commits: null,
        pullRequests: null,
        stars: null,
        followers: null,
      }),
    );
    expect(count(missing, ">--</text>")).toBe(5);
  });
});

describe("renderErrorCard", () => {
  it("renders the same canvas with an escaped message", () => {
    const svg = renderErrorCard(
      "User not found",
      '@x <bad> "name"',
      "Check the spelling.",
    );
    expect(svg).toContain('width="840" height="384"');
    expect(svg).toContain("User not found");
    expect(svg).toContain("&lt;bad&gt;");
    expect(svg).toContain("&quot;name&quot;");
    expect(svg).not.toContain("<bad>");
    expect(svg).not.toContain("<script");
  });
});
