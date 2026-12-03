import { LANG_BAR_WIDTH } from "../config.js";
import { shortName } from "../format.js";
import { languageTotal, topLanguages } from "../languages.js";
import type { LanguageStatus } from "../types.js";
import { escapeXml } from "./escape.js";
import { FALLBACK_LANGUAGE_COLORS, LANGUAGE_COLORS } from "./theme.js";

const LABEL_POSITIONS: ReadonlyArray<readonly [number, number]> = [
  [24, 338],
  [293, 338],
  [557, 338],
  [24, 355.5],
  [293, 355.5],
  [557, 355.5],
];

const TRACK =
  `<rect x="24" y="308" width="792" height="8" rx="4" ` +
  `fill="rgba(255,255,255,0.10)"/>`;

export function renderLanguages(
  languages: Record<string, number>,
  status: LanguageStatus = "ok",
): string {
  const delay = 0.714;
  const duration = 1.4;
  const start =
    `<g><animate attributeName="opacity" values="0;0;1" keyTimes="0;${delay};1" ` +
    `dur="${duration}s" fill="freeze" calcMode="spline" ` +
    `keySplines="0 0 1 1;0.16 1 0.3 1"/>` +
    `<animateTransform attributeName="transform" type="translate" values="0 8;0 8;0 0" ` +
    `keyTimes="0;${delay};1" dur="${duration}s" fill="freeze" calcMode="spline" ` +
    `keySplines="0 0 1 1;0.16 1 0.3 1"/>` +
    `<text class="m" x="24" y="296" font-size="10.5" fill="#60a5fa">` +
    `TOP LANGUAGES BY CODE SIZE${status === "partial" ? " (PARTIAL)" : ""}</text>`;

  const total = languageTotal(languages);
  const top = topLanguages(languages);

  if (status === "unavailable") {
    return `${start}${emptyBody(
      "Language data unavailable",
      "GitHub language lookups failed. Other stats still render.",
    )}</g>`;
  }

  if (status === "empty" || total <= 0 || top.length === 0) {
    return `${start}${emptyBody(
      "No public language data",
      "Public repositories report no code languages.",
    )}</g>`;
  }

  const bars: string[] = [];
  const labels: string[] = [];
  let cursor = 24;
  let used = 0;

  top.forEach((language, index) => {
    const width = (LANG_BAR_WIDTH * language.bytes) / total;
    const color = languageColor(language.name, index);
    bars.push(
      `<rect x="${cursor.toFixed(1)}" y="308" width="${width.toFixed(1)}" height="8" fill="${color}"/>`,
    );
    cursor += width;
    used += width;

    const position = LABEL_POSITIONS[index];
    if (!position) {
      return;
    }
    const [labelX, labelY] = position;
    const inset = labelX === 24 ? 5 : 0;
    labels.push(
      `<circle cx="${labelX + inset}" cy="${labelY - 4.5}" r="4" fill="${color}"/>` +
        `<text class="b" x="${labelX + inset + 10}" y="${labelY}" font-size="13" ` +
        `fill="rgba(255,255,255,0.78)">${escapeXml(shortName(language.name))} ` +
        `${language.percent.toFixed(1)}%</text>`,
    );
  });

  if (used < LANG_BAR_WIDTH) {
    bars.push(
      `<rect x="${cursor.toFixed(1)}" y="308" width="${(LANG_BAR_WIDTH - used).toFixed(1)}" height="8" ` +
        `fill="rgba(255,255,255,0.10)"/>`,
    );
  }

  const body = `<g clip-path="url(#langs)">${bars.join("")}</g>${labels.join("")}`;
  return `${start}${body}</g>`;
}

function emptyBody(title: string, hint: string): string {
  return (
    TRACK +
    `<text class="b" x="24" y="338" font-size="13" ` +
    `fill="rgba(255,255,255,0.78)">${escapeXml(title)}</text>` +
    `<text class="b" x="24" y="357" font-size="12.5" ` +
    `fill="rgba(255,255,255,0.48)">${escapeXml(hint)}</text>`
  );
}

function languageColor(name: string, index: number): string {
  const known = Object.hasOwn(LANGUAGE_COLORS, name)
    ? LANGUAGE_COLORS[name]
    : undefined;
  return known ?? FALLBACK_LANGUAGE_COLORS[index % FALLBACK_LANGUAGE_COLORS.length];
}
