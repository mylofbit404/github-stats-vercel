# GitHub Stats Card

![Version](https://img.shields.io/badge/version-1.0.0-blue)
![TypeScript](https://img.shields.io/badge/typescript-5.9-3178c6)
![Node](https://img.shields.io/badge/node-26.x-brightgreen)
![Platform](https://img.shields.io/badge/platform-Vercel-black)
![License](https://img.shields.io/badge/license-MIT-green)

A public Vercel Function that renders an 840 by 384 animated GitHub stats card from live data for any username. The account is selected entirely by the `user` query parameter, so one deployment serves every profile and nothing is regenerated or committed when stats change.

## Features

- **Live rendering**: The SVG is built per request from the GitHub REST API and a public contributions API. No snapshot file is read by the live endpoint.
- **Account switching by URL**: `?user=mylofbit404` and `?user=nashzhee404` use the same code path. No username or stats are compiled into the source.
- **Faithful card design**: Header with pulse and streak, five stat tiles, a 53 by 7 heatmap, streak summary, animated scan overlay, and a language bar.
- **Calendar intelligence**: Current streak, longest streak, and active days are computed from the daily contribution payload with a fixed Sunday-first grid.
- **Language breakdown**: Byte counts from the largest public repositories produce up to six colored segments with percentages. Empty, unavailable, and partial states are rendered distinctly.
- **Graceful degradation**: A failed source blanks only its own metric. Unknown users and rate limits render a readable SVG error card instead of a broken image.
- **Two cache layers**: A five minute per-instance cache with request coalescing capped at 500 entries, and a one hour CDN cache with a one day stale window.
- **Safe output**: Strict login validation, XML escaping, fixed upstream hosts, no scripts in the SVG, hardened response headers, a 20 second global upstream deadline, and a best-effort per-client rate limit.
- **Preview page**: A dark, heatmap-inspired page that loads a card, reports status, and generates a copyable README embed line.
- **Health endpoint and daily cron**: `/api/health` proves the deployment is routing, and a daily Vercel cron exercises it.
- **Zero runtime dependencies**: The function uses the platform `fetch`, standard Node APIs, and hand-built SVG strings.

## Tech Stack

- **Language**: TypeScript 5.9, strict mode.
- **Runtime**: Node.js 26 on Vercel Functions, with fluid compute enabled.
- **HTTP layer**: Vercel's `/api` directory convention, no framework.
- **Frontend**: Static HTML, CSS, and vanilla JavaScript in `public/`.
- **Data**: GitHub REST API v2022-11-28 and `github-contributions-api.jogruber.de`.
- **Testing**: Vitest 5 with fixture-backed fetch stubs.
- **Tooling**: Vercel CLI invoked on demand through `npx`, tsx for the sample renderer, headless Chrome for visual checks.

## Requirements

- Node.js 26.x, matching `.nvmrc`, the declared engine, and the Vercel Project Settings.
- npm 10 or newer.
- A Vercel account for deployment. The Hobby plan is sufficient.
- Recommended: a free GitHub personal access token. It raises the GitHub API limit from 60 to 5,000 requests per hour; no scopes are needed for public data.

No database, queue, object storage, or external service account is required.

## Getting Started

```bash
cd github-stats-vercel
npm install
npm run typecheck
npm test
```

Start the local Vercel environment:

```bash
npx vercel login
npx vercel dev
```

Open the printed local URL, enter a username, and load the card. The card endpoint is available at `/api/card?user=mylofbit404` on the same origin.

Optional local render and screenshot:

```bash
npm run sample
npm run screenshot
```

The sample script renders the golden fixture through the real orchestration into `artifacts/`. The screenshot script rasterizes both the generated card and the reference card at 840 by 384. It expects macOS Chrome and the reference file at `../github-stats.svg`.

## Usage

Render a card:

```text
https://your-project.vercel.app/api/card?user=mylofbit404
https://your-project.vercel.app/card?user=mylofbit404
```

Embed it in a README:

```html
<img
  src="https://your-project.vercel.app/api/card?user=mylofbit404"
  width="840"
  height="384"
  alt="GitHub stats for mylofbit404"
>
```

Switch accounts by changing only the query value:

```text
https://your-project.vercel.app/api/card?user=nashzhee404
https://your-project.vercel.app/api/card?user=some-other-user
```

Sample render from a captured fixture with public language data:

![Sample GitHub stats card](public/github-stats.svg)

Bypass caches after a change:

```text
https://your-project.vercel.app/api/card?user=mylofbit404&v=2
```

The `v` parameter is ignored by the function. It changes the URL so the Vercel CDN and GitHub camo both fetch a fresh copy.

Behavior notes:

| Case | Response |
|------|----------|
| Valid user | 200 with the animated SVG |
| Missing or invalid `user` | 400 with an SVG error card |
| Unknown GitHub user | 200 with a "User not found" SVG card |
| GitHub rate limit | 200 with a "GitHub rate limit" SVG card |
| Client rate limit | 429 with a "Too many requests" SVG card and `Retry-After` |
| `HEAD` request | Same headers, no body |
| Other methods | 405 with `Allow: GET, HEAD` |
| `/api/health` | `{"ok":true,"service":"github-stats-card"}` |

The preview page at `/` loads any username, shows loading and error states, keeps the last successful card visible on failure, and writes the embed line to a copy button.

Project documentation:

| Document | Contents |
|----------|----------|
| [Architecture](Docs/ARCHITECTURE.md) | Request flow, modules, caching, failure isolation, security |
| [API](Docs/API.md) | Endpoints, headers, status codes, examples, cache busting |
| [Data Sources](Docs/DATA-SOURCES.md) | Upstream endpoints, aggregation rules, rate limits |
| [Deployment](Docs/DEPLOYMENT.md) | CLI steps, environment, cron, rollback |
| [Operations](Docs/OPERATIONS.md) | Health checks, logs, failure playbooks, token rotation |
| [Testing](Docs/TESTING.md) | Test map, fixtures, golden test, visual verification |
| [Design](Docs/DESIGN.md) | Layout, palette, typography, motion, accessibility |

## Configuration

| Variable | Required | Purpose | Default |
|----------|----------|---------|---------|
| `GITHUB_TOKEN` | No | Raises GitHub core and search rate limits and authenticates upstream requests | Empty |

Set the token in Vercel:

```bash
npx vercel env add GITHUB_TOKEN production
npx vercel env add GITHUB_TOKEN preview
npx vercel deploy --prod
```

A classic token with no scopes can read public data and raises the limit. A fine-grained token with read-only public repository access also works. The token is sent only to `api.github.com` and is never returned to clients.

Runtime behavior is tuned in `lib/config.ts`:

| Setting | Value |
|---------|-------|
| Repository pages | 3 pages of 100 |
| Language repositories | 10 largest non-fork repositories |
| Upstream concurrency | 4 |
| Upstream timeout | 8 seconds, one retry |
| Global handler deadline | 20 seconds upstream budget |
| Instance cache | 5 minutes, 500 entries |
| Client rate limit | 240 requests per minute per client IP |
| Per-client rate-limit keys | 10,000 tracked keys |
| Browser cache | 5 minutes |
| CDN cache | 1 hour fresh, 1 day stale |
| Function duration | 30 seconds |

## Deployment

Deploy a preview:

```bash
npx vercel
```

Promote to production:

```bash
npx vercel deploy --prod
```

No build command or output directory is configured. Vercel serves `public/` statically and compiles the TypeScript functions in `api/`. The `/card` rewrite, daily `17 3 * * *` health cron, and security headers are defined in `vercel.json`.

Before sharing the URL, confirm:

- The production alias returns an SVG from `/api/card?user=mylofbit404`.
- `/api/health` returns the JSON probe.
- Vercel Deployment Protection is disabled for the production alias, otherwise GitHub cannot load README images.
- `GITHUB_TOKEN` is set for production traffic.

Full deployment details, custom domains, verification commands, and rollback steps are in [Docs/DEPLOYMENT.md](Docs/DEPLOYMENT.md).

## License

MIT License. See [LICENSE](LICENSE).
