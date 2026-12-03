# Testing

The project uses Vitest with TypeScript. Tests run without network access by replacing `fetch` with fixture-backed routes.

## Commands

```bash
npm run typecheck   # tsc --noEmit
npm test            # vitest run
npm run test:watch  # vitest in watch mode
```

Current state: typecheck clean, 11 test files, 99 tests passing.

## Test map

| File | Covers |
|------|--------|
| `tests/validate.test.ts` | Login rules, query parsing, repeated parameters, traversal and markup rejection |
| `tests/contributions.test.ts` | Grid placement, Sunday-first weeks, window boundaries, streak math, duplicate dates, level clamping |
| `tests/languages.test.ts` | Byte totals, sorting, percentages, six language cap, truncation, reserved keys |
| `tests/render.test.ts` | Canvas size, 371 heatmap cells, five tiles, number formatting, plurals, language bar, escaping, accessibility label |
| `tests/golden.test.ts` | End-to-end card from the captured fixture, exact tile strings, headers, cache directives |
| `tests/card-route.test.ts` | Success, canonical login, not found, rate limit, 429 client rate limit, partial failures, language status, validation, HEAD, 405, token handling, instance cache |
| `tests/health.test.ts` | JSON body, cache header, HEAD, 405 |
| `tests/imports.test.ts` | Explicit file extensions on every relative import in `api/` and `lib/` |
| `tests/render-cache.test.ts` | Request coalescing, cacheable-only storage, TTL expiry, 500-entry cap |
| `tests/rate-limit.test.ts` | Per-client window, key isolation, reset, `clientKey` extraction |
| `tests/language-fetch.test.ts` | `fetchLanguageBytes` empty/unavailable/partial status, reserved-key hardening, port/credential blocking |

## Fixtures

`tests/fixtures/nashzhee404.json` and `tests/fixtures/mylofbit404.json` are captured real payloads from the GitHub REST API and the contributions API. They include:

- Profile login and followers.
- Repository list with size, fork flag, stars, and language URLs.
- Commit and pull request search totals.
- Contribution days with date, count, and level.
- Language byte maps keyed by language URL.

The golden fixture is the account used to verify the original card. Its expected values are 3,186 contributions, 317 commits, 100 pull requests, 0 stars, 1 follower, a 38 day streak, 95 active days, and no language data.

Fixtures are static. Tests do not depend on the current date because the calendar anchors to the latest date in the payload.

## What the golden test asserts

- HTTP 200 with the SVG content type.
- The canonical login appears in the header.
- Exact coordinate and value strings for all five tiles.
- The streak and calendar headers.
- The empty language state (`empty`), and a distinct `unavailable` state on language-lookup failure.
- Exactly 371 heatmap cells.
- No `undefined`, `NaN`, or `<script>` in the output.
- Cache-Control, Vercel-CDN-Cache-Control, CORS, noindex, nosniff, CSP, and Content-Length.

This is intentionally strict. A layout regression that moves a tile fails the test.

## Partial failure tests

The route suite forces individual upstream failures and checks the rendered result:

- Profile 404 produces the user not found card with a 300 second cache.
- Profile 403 produces the rate limit card with a 60 second cache.
- Contributions 500 produces dashes, an empty heatmap, and zero streaks.
- Language 500 produces `unavailable`, not `empty`.
- A missing or invalid user is rejected before any upstream call.

## Token handling test

The suite sets a fake token, captures every upstream request, and asserts:

- GitHub calls include `Authorization: Bearer ...`.
- The contributions API call does not include the header.
- The token never appears in the SVG.

## Visual verification

```bash
npm run sample
npm run screenshot
```

`npm run sample` renders the golden fixture through the real orchestration and writes both the live SVG and an animation-stripped copy to `artifacts/`. `npm run screenshot` uses headless Chrome to rasterize the generated card and the reference card at 840 by 384.

On the verified build, both PNGs are byte-identical. The generated SVG also matches the reference SVG except for one intentional change: the accessibility label formats the contribution count with a thousands separator.

## Adding tests

- Put new unit tests beside the existing files in `tests/`.
- Import the TypeScript modules directly, using explicit `.js` extensions on relative imports. Vitest resolves them to the `.ts` source, and the compiled Vercel output needs the extension at runtime.
- Use `fixtureHandler` and `installFetch` from `tests/helpers.ts` for anything that touches the network.
- Use `invoke` from the helpers to call a Vercel handler with a fake request and response.
- Call `clearRenderCache()` before and after tests that exercise the route, so cached cards do not leak between cases.
- Always unstub globals in `afterEach`.

## Limitations

- No live network test runs in the suite. Upstream schema changes are caught by fixtures and by production logs, not by CI.
- The preview page has no automated browser test. It is verified manually.
- There is no load test. Capacity planning is based on documented rate limits and CDN behavior.
- The screenshot comparison expects macOS Chrome and the reference file outside the project directory. It is a local verification tool, not a CI gate.
