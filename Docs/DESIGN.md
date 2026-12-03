# Design

The card is a compact instrument panel: dark surface, one blue accent, monospace labels, and a contribution heatmap that doubles as the page motif. The design is fixed at 840 by 384 so the same artwork works in a README, a profile page, and the preview stage.

## Canvas

| Property | Value |
|----------|-------|
| Width | 840 |
| Height | 384 |
| Corner radius | 14 |
| Background | `#0b1012` |
| Border | `rgba(255,255,255,0.09)` |
| Outer margin | 24 left and right |

## Layout

| Element | Position | Size |
|---------|----------|------|
| Header row | y 30 baseline | Full width |
| Stat tiles | y 46 | 150.4 by 74, radius 10 |
| Tile spacing | x 24, 184.4, 344.8, 505.2, 665.6 | 10.4 gap |
| Calendar header | y 148 baseline | Full width |
| Heatmap | x 24, y 160 | 53 columns by 7 rows, 15 step, 12 cell |
| Language header | y 296 baseline | Full width |
| Language bar | x 24, y 308 | 792 by 8, radius 4 |
| Language labels | y 338 and 355.5 | Three columns |

Tile values sit at `x + 14`, baseline 84, size 26. Tile labels sit at the same x, baseline 104, size 10.5.

## Palette

| Token | Value | Use |
|-------|-------|-----|
| Surface | `#0b1012` | Card background |
| Panel | `#0f171c` | Stat tiles |
| Highlight panel | `rgba(37,99,235,0.14)` | Contributions tile |
| Highlight border | `#4c8ce9` | Contributions tile |
| Accent | `#60a5fa` | Labels, scan line, active cells |
| Text | `#f3f4f6` | Values and titles |
| Muted | `rgba(255,255,255,0.62)` | Secondary labels |
| Faint | `rgba(255,255,255,0.14)` | Empty heatmap cells, tile borders |
| Success | `#22c55e` | Streak dot and label |
| Danger | `#f87171` | Error card state |
| Level 1 | `#2459c6` | Lowest activity |
| Level 2 | `#3872d7` | Low activity |
| Level 3 | `#4c8ce9` | Medium activity |
| Level 4 | `#60a5fa` | Highest activity |

There are no gradients, no glass surfaces, and no decorative shadows inside the SVG. The single accent color carries hierarchy: section labels, the scan line, the language wipe, and the active metric.

## Typography

| Class | Stack | Weight | Use |
|-------|-------|--------|-----|
| `.m` | JetBrains Mono, SFMono-Regular, Consolas, Menlo, monospace | 700, tracking 1.2 | Labels, header, footer |
| `.n` | Segoe UI, Inter, system sans | 800, tabular numerals | Stat values, error titles |
| `.b` | Segoe UI, Inter, system sans | 500 | Language labels, messages |

All labels are uppercase. Numerals are tabular so values do not shift width as counts change. Text is real text, not paths, so it stays selectable and accessible.

## Heatmap

- 53 columns, 7 rows, Sunday first.
- The last column is the current week. The first column starts 52 weeks before the current Sunday.
- Cell fill follows the contribution level, clamped to 0 through 4.
- Empty cells use the faint white fill rather than a transparent cell, so the grid is visible even with no activity.
- The activity column is emphasized by the scan overlay, a 13 by 107 rounded rectangle that sweeps from right to left over 12 seconds.

## Language bar

- Width 792, height 8, radius 4, clipped by an animated clip path.
- Segments are proportional to language bytes across the selected repositories.
- A faint track fills any remaining width.
- Percentages are calculated against the full collected total, so the six displayed languages may not sum to 100 percent.
- Known languages use their conventional colors. Unknown languages use a fixed fallback sequence; prototype-named keys such as `constructor` never resolve to an inherited value.
- An empty state reads "No public language data" with the hint "Public repositories report no code languages."; a failed lookup reads "Language data unavailable"; partial failure keeps the bar and adds `(PARTIAL)` to the header.

## Motion

| Element | Delay | Duration | Motion |
|---------|-------|----------|--------|
| Contributions tile | 0.200 | 0.50 | Fade and rise 8 px |
| Commits tile | 0.310 | 0.58 | Fade and rise 8 px |
| Pull requests tile | 0.394 | 0.66 | Fade and rise 8 px |
| Stars tile | 0.459 | 0.74 | Fade and rise 8 px |
| Followers tile | 0.512 | 0.82 | Fade and rise 8 px |
| Heatmap columns | 0.529 + 0.0075 per column | 0.85 + 0.015 per column | Fade and rise |
| Language section | 0.714 | 1.40 | Fade and rise |
| Scan sweep | 0.800 of 2.00 | 12.00, repeating | Discrete leftward steps |
| Streak dot | 0 | 2.00, repeating | Radius 4 to 11, opacity 0.9 to 0 |
| Language bar | 0 | 2.00, once | Clip wipe from left |
| Scan pulse | 0 | 2.00, repeating | Scale 1 to 1.9, fade out |

The entrance sequence completes in about 1.6 seconds. The scan and pulse loops are slow and low contrast, avoiding a flashing effect.

## Error cards

Error states use the same canvas, background, border, and typography:

- Header label stays blue.
- Status text and dot use the danger color.
- Title at 40 px, message at 16 px, hint at 14 px.
- Footer states the request shape and canvas size.
- No animation is required for an error to be readable.

## Accessibility

- The SVG declares `role="img"` and an `aria-label` containing the login, contribution count, streak, and stars.
- Error cards describe the failure in text.
- Text remains text. No text is converted to paths.
- Contrast is high: light text on a near black surface, blue accents at readable weight.
- The SVG does not branch on `prefers-reduced-motion`. Motion is short, slow, and non-flashing, but a static variant is not generated.
- The card has no interactive elements, so keyboard behavior is not applicable inside the SVG.

## Preview page

The preview page extends the card's visual language instead of using a generic dashboard layout:

- Three stacked panels: card source, preview, README embed.
- Panel titles use the same monospace uppercase treatment as the card labels.
- The brand mark is a 3 by 3 grid of cells, a direct reference to the heatmap.
- A single blue accent is used for primary actions and focus rings.
- Controls are at least 44 px tall, inputs use the monospace stack, and focus is always visible.
- The empty state shows a faint heatmap pattern rather than an illustration.
- Status text has loading, success, and error colors, and is announced through `aria-live`.
- The layout stacks on small screens. The embed row becomes a column and the card frame keeps its 840 by 384 aspect ratio.
- Dark is the default identity, with a light palette behind `prefers-color-scheme: light`.
- The card image transition is disabled under `prefers-reduced-motion`.

## Deliberate exclusions

- No gradient hero, no glass panels, no pill-shaped controls, no glow.
- No decorative icons or emoji.
- No fake browser chrome around the preview.
- No marketing sections. The page does one job: load a username, show the card, produce the embed line.
