import { CARD_HEIGHT, CARD_WIDTH } from "../config.js";
import { escapeXml } from "./escape.js";
import { FONT_STYLE } from "./theme.js";

export function renderErrorCard(title: string, message: string, hint: string): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" ` +
    `viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}" role="img" ` +
    `aria-label="GitHub stats card error: ${escapeXml(message)}">` +
    FONT_STYLE +
    '<rect x="0.5" y="0.5" width="839" height="383" rx="14" fill="#0b1012" ' +
    'stroke="rgba(255,255,255,0.09)"/>' +
    '<text class="m" x="24" y="30" font-size="10.5" fill="#60a5fa">GITHUB STATS</text>' +
    '<circle cx="735" cy="26.5" r="4" fill="#f87171"/>' +
    '<text class="m" x="816" y="30" font-size="10.5" fill="#f87171" ' +
    'text-anchor="end">CARD ERROR</text>' +
    '<line x1="24" y1="52" x2="816" y2="52" stroke="rgba(255,255,255,0.09)"/>' +
    `<text class="n" x="24" y="168" font-size="40" fill="#f3f4f6">${escapeXml(title)}</text>` +
    `<text class="b" x="24" y="206" font-size="16" fill="rgba(255,255,255,0.72)">${escapeXml(message)}</text>` +
    `<text class="b" x="24" y="236" font-size="14" fill="rgba(255,255,255,0.48)">${escapeXml(hint)}</text>` +
    '<line x1="24" y1="330" x2="816" y2="330" stroke="rgba(255,255,255,0.09)"/>' +
    '<text class="m" x="24" y="354" font-size="10.5" fill="rgba(255,255,255,0.32)">' +
    'GET /API/CARD?USER=USERNAME</text>' +
    '<text class="m" x="816" y="354" font-size="10.5" fill="rgba(255,255,255,0.32)" ' +
    'text-anchor="end">840 X 384</text>' +
    "</svg>"
  );
}
