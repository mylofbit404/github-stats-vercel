import {
  CELL_SIZE,
  DAYS_PER_WEEK,
  GRID_STEP,
  GRID_X,
  GRID_Y,
} from "../config.js";
import { LEVEL_FILLS } from "./theme.js";

export function renderHeatmapColumn(
  week: number,
  levels: number[],
  header = "",
): string {
  const x = GRID_X + week * GRID_STEP;
  const delay = 0.529 + week * 0.0075;
  const duration = 0.85 + week * 0.015;

  let cells = "";
  for (let row = 0; row < DAYS_PER_WEEK; row += 1) {
    const level = levels[row] ?? 0;
    const fill = LEVEL_FILLS[level] ?? LEVEL_FILLS[0];
    cells +=
      `<rect x="${x}" y="${GRID_Y + row * GRID_STEP}" width="${CELL_SIZE}" height="${CELL_SIZE}" rx="2" ` +
      `fill="${fill}"/>`;
  }

  return (
    `<g><animate attributeName="opacity" values="0;0;1" keyTimes="0;${delay.toFixed(3)};1" ` +
    `dur="${duration.toFixed(2)}s" fill="freeze" calcMode="spline" ` +
    `keySplines="0 0 1 1;0.16 1 0.3 1"/>` +
    `<animateTransform attributeName="transform" type="translate" values="0 8;0 8;0 0" ` +
    `keyTimes="0;${delay.toFixed(3)};1" dur="${duration.toFixed(2)}s" fill="freeze" calcMode="spline" ` +
    `keySplines="0 0 1 1;0.16 1 0.3 1"/>${header}${cells}</g>`
  );
}
