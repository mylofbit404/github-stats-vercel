import { escapeXml } from "./escape.js";

export function renderTile(
  x: number,
  value: string,
  label: string,
  highlight: boolean,
  delay: string,
  duration: string,
): string {
  const fill = highlight ? "rgba(37,99,235,0.14)" : "#0f171c";
  const stroke = highlight ? "#4c8ce9" : "rgba(255,255,255,0.14)";
  return (
    `<g><animate attributeName="opacity" values="0;0;1" keyTimes="0;${delay};1" ` +
    `dur="${duration}s" fill="freeze" calcMode="spline" ` +
    `keySplines="0 0 1 1;0.16 1 0.3 1"/>` +
    `<animateTransform attributeName="transform" type="translate" values="0 8;0 8;0 0" ` +
    `keyTimes="0;${delay};1" dur="${duration}s" fill="freeze" calcMode="spline" ` +
    `keySplines="0 0 1 1;0.16 1 0.3 1"/>` +
    `<rect x="${x}" y="46" width="150.4" height="74" rx="10" fill="${fill}" stroke="${stroke}"/>` +
    `<text class="n" x="${x + 14}" y="84" font-size="26" fill="#f3f4f6">${escapeXml(value)}</text>` +
    `<text class="m" x="${x + 14}" y="104" font-size="10.5" ` +
    `fill="rgba(255,255,255,0.62)">${label}</text></g>`
  );
}
