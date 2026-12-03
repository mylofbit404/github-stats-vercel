import { CARD_HEIGHT, CARD_WIDTH, WEEKS } from "../config.js";
import { formatNumber } from "../format.js";
import type { CardData } from "../types.js";
import { escapeXml } from "./escape.js";
import { renderHeatmapColumn } from "./heatmap.js";
import { renderLanguages } from "./languages.js";
import { DEFS, FONT_STYLE, SCAN_OVERLAY } from "./theme.js";
import { renderTile } from "./tiles.js";

export function renderSvg(card: CardData): string {
  const user = escapeXml(card.user);
  const streakLabel = `${card.currentStreak} DAY${card.currentStreak === 1 ? "" : "S"} STREAK`;
  const dotCx = 816 - streakLabel.length * 7.5 - 11;

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" ` +
      `height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}" role="img" ` +
      `aria-label="GitHub stats for @${user}: ${formatNumber(card.contributions)} contributions last year, ` +
      `${card.currentStreak} day streak, ${formatNumber(card.stars)} stars">`,
    FONT_STYLE,
    '<rect x="0.5" y="0.5" width="839" height="383" rx="14" fill="#0b1012" ' +
      'stroke="rgba(255,255,255,0.09)"/>',
    DEFS,
    `<text class="m" x="24" y="30" font-size="10.5" fill="#60a5fa">` +
      `GITHUB | @${user}</text>`,
    `<circle cx="${dotCx.toFixed(1)}" cy="26.5" r="4" fill="none" stroke="#22c55e" ` +
      `stroke-width="1.5"><animate attributeName="r" values="4;11" dur="2s" ` +
      `repeatCount="indefinite"/><animate attributeName="opacity" values="0.9;0" ` +
      `dur="2s" repeatCount="indefinite"/></circle>`,
    `<circle cx="${dotCx.toFixed(1)}" cy="26.5" r="4" fill="#22c55e"/>`,
    `<text class="m" x="816" y="30" font-size="10.5" fill="#22c55e" ` +
      `text-anchor="end">${streakLabel}</text>`,
    renderTile(24, formatNumber(card.contributions), "CONTRIBUTIONS", true, "0.200", "0.50"),
    renderTile(184.4, formatNumber(card.commits), "COMMITS", false, "0.310", "0.58"),
    renderTile(344.8, formatNumber(card.pullRequests), "PULL REQUESTS", false, "0.394", "0.66"),
    renderTile(505.2, formatNumber(card.stars), "STARS EARNED", false, "0.459", "0.74"),
    renderTile(665.6, formatNumber(card.followers), "FOLLOWERS", false, "0.512", "0.82"),
  ];

  const header =
    '<text class="m" x="24" y="148" font-size="10.5" fill="#60a5fa">' +
    "PAST 12 MONTHS</text>" +
    `<text class="m" x="816" y="148" font-size="10.5" ` +
    `fill="rgba(255,255,255,0.62)" text-anchor="end">LONGEST STREAK ` +
    `${card.longestStreak}  &#183;  ${card.activeDays} ACTIVE DAYS</text>`;

  parts.push(renderHeatmapColumn(0, card.grid[0] ?? [], header));
  for (let week = 1; week < WEEKS; week += 1) {
    parts.push(renderHeatmapColumn(week, card.grid[week] ?? []));
  }

  parts.push(SCAN_OVERLAY);
  parts.push(renderLanguages(card.languages, card.languageStatus));
  parts.push("</svg>");
  return parts.join("");
}
