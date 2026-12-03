# PLAN: Vercel GitHub Stats Card

Status: draft for review. No implementation code has been written yet.
Date: 2026-12-02
Target: Vercel Hobby (free tier), public production deployment.
Workspace: `/Users/gilber/Downloads/test8/github-stats-vercel`

---

## 1. Objective

Serve the existing 840x384 animated GitHub stats card from a public Vercel URL, rendered on demand from live GitHub data.

The only thing that changes when switching accounts is the `user` query parameter:

```text
https://<project>.vercel.app/api/card?user=nashzhee404
https://<project>.vercel.app/api/card?user=mylofbit404
```

No username is compiled into the code. No stats used by the live endpoint are stored in the repo. No live SVG file needs to be regenerated or committed. The SVG is produced per request and cached at the CDN edge.

This replaces the manual `sync_stats.py` snapshot workflow. It does not replace or modify the existing files at the workspace root; the new project lives in its own folder.

---

## 2. Baseline (what already works)

The current card at `/Users/gilber/Downloads/test8/github-stats.svg` is the design source of truth. Verified output for `nashzhee404`:

| Field | Value |
|---|---|
| Contributions (last 12 months) | 3,186 |
| Commits authored | 317 |
| Pull requests authored | 100 |
| Stars earned (owned, non-fork) | 0 |
| Followers | 1 |
| Current streak | 38 days |
| Longest streak (within 12 months) | 38 days |
| Active days | 95 |
| Languages | No public language data |
| Heatmap | 53 weeks x 7 days, 371 cells |
| Canvas | 840 x 384, dark card, animated |

The visual structure that must be preserved:

1. Header row: `GITHUB | @username`, pulsing green status dot, green streak label aligned right.
2. Five stat tiles: contributions (highlighted), commits, pull requests, stars earned, followers.
3. Calendar header: `PAST 12 MONTHS` and `LONGEST STREAK n - n ACTIVE DAYS`.
4. Heatmap: 53 columns x 7 rows, 12px cells, 15px pitch, level fills 0-4.
5. Scan overlay with a 12s discrete sweep and a pulsing reticle.
6. Language section: clipped reveal bar at y=308, up to six labels in a 3x2 grid, or the `No public language data` state.

The port is a line-by-line behavioral match, not a redesign. The existing SVG constants, animation timings, colors, and layout coordinates carry over unchanged.

---

## 3. Constraints

| Constraint | Decision |
|---|---|
| Host | Vercel Hobby, free, public production URL |
| Language | JavaScript/TypeScript only. No Python files in this project. |
| Username | Runtime parameter only. Zero hardcoded usernames in source, config, or fixtures used by production code. |
| Stats | Fetched live by the endpoint. No stored stats. The only static snapshot is the documented fallback at `public/github-stats.svg`, and the live URL never reads it. |
| Design | Preserve the current 840x384 animated card and all five tiles. |
| Folder | New folder inside `/Users/gilber/Downloads/test8`. Nothing outside it. |
| Scope now | `PLAN.md` only. Implementation starts after approval. |

On Python: Vercel does support Python functions on Hobby. The project is TypeScript-only because that is the operator requirement, and because a zero-dependency Node function produces a smaller, faster deployment here. The plan does not depend on the claim that Python is unsupported.

---

## 4. Key decisions

| Area | Decision | Why |
|---|---|---|
| Runtime | Vercel Function, Node.js runtime, TypeScript | Native `/api` support, no framework, no separate build command, smallest bundle |
| Framework | None (plain `/api` + static `public/`) | Next.js/Astro add build weight and routing surface with no benefit for one endpoint |
| Route | `GET /api/card?user={login}` | Explicit, cacheable, trivially embeddable |
| Alias | `/card?user={login}` via rewrite | Cleaner URL, same handler |
| Render | Pure string SVG builder | No DOM, no native modules, deterministic and testable |
| Data | GitHub REST + jogruber contributions API | Public data, no scraping, no Python |
| Cache | CDN `s-maxage=3600`, SWR 24h | One upstream render per user per hour, not per view |
| Token | Optional but recommended `GITHUB_TOKEN` | 5,000 req/h instead of 60 req/h on shared egress IPs |
| Auth | None on the endpoint | It serves public data and must load in a README `<img>` |
| Preview UI | Static page in `public/` | No framework, no build, useful for testing and embedding |
| Deployment | Vercel CLI, production deploy | Workspace is not a git repo; stable URL required for README |

Alternatives rejected:

| Option | Reason rejected |
|---|---|
| Next.js App Router | Adds framework build time and bundle size for a single image route |
| Python function | Excluded by operator requirement |
| GitHub Action regenerating an SVG | Rejected earlier; requires a scheduled job and a stored username |
| Client-side JS card | GitHub strips scripts in README embeds |
| Third-party card service | Different design, no control |
| Database or KV store | Not needed; CDN cache covers the load |

---

## 5. Vercel guidance applied

The plan follows the Vercel skills at `vercel-labs/agent-skills`:

- `deploy-to-vercel`: check git remote, `.vercel` link, CLI auth, and team scope before deploying; preview first; production only on explicit request; report the deployment URL.
- `vercel-cli-with-tokens`: read `VERCEL_TOKEN` from the environment, never pass it as a CLI flag; use `VERCEL_ORG_ID` + `VERCEL_PROJECT_ID` when available; `vercel env add` for secrets.
- `vercel-optimize`: cache-first design, minimal function duration, no unnecessary invocations, and cost reasoning backed by the Hobby allotments.

---

## 6. Free-tier budget

Verified Hobby limits (Vercel docs, current at plan time):

| Resource | Hobby allowance |
|---|---|
| Function invocations | 1,000,000 / month |
| Fast Data Transfer | 100 GB / month |
| Active CPU | 4 hours / month |
| Provisioned memory | 360 GB-hours / month |
| Function duration | 300s max (default and max) |
| Function memory | 2 GB / 1 vCPU max |
| Deployments | 100 / day |
| Projects | 200 |
| Runtime logs | 1 hour retention |

Estimated usage with the planned cache policy:

| Scenario | Invocations / month | Transfer / month | Active CPU / month |
|---|---|---|---|
| 10,000 card views, 1h CDN cache | well under 10,000 (cache absorbs repeats) | ~0.5 GB at 54 KB per miss | ~10-30 min |
| 100,000 card views | under 100,000 | ~5.4 GB worst case | ~1-2 h worst case |

Both fit. Transfer is the safest margin at roughly 5% of the 100 GB allowance even at 100k views. Active CPU stays under the 4-hour cap because a render is string building plus network wait; GitHub latency does not count as CPU.

GitHub API budget per unique user per hour:

| Call | Count |
|---|---|
| Profile | 1 |
| Repos (paginated, cap 3 pages) | 1-3 |
| Commit search | 1 |
| PR search | 1 |
| Language lookups (cap 10 repos, concurrency 4) | up to 10 |
| Contributions calendar | 1 |
| Total | ~15-17 |

At one render per user per hour that is roughly 11,000-12,500 GitHub requests per user per month. A token at 5,000 requests/hour absorbs it easily. Without a token, the shared Vercel egress IP competes for 60 requests/hour, which is the main operational risk.

### 6.1 Idle behavior and uptime

A Vercel deployment does not go offline because nobody visits it. There is no free-tier "spin down and die" behavior like a Render free web service:

| What people call "dead" | What actually happens on Vercel |
|---|---|
| Server sleeps | Functions scale to zero after roughly 5-10 minutes of no traffic. The next request starts a new instance (cold start). The URL stays valid. |
| First load is slow | A cold start adds latency, typically a few hundred milliseconds to about 2 seconds for this bundle. Fluid compute adds bytecode caching and production pre-warming. |
| Site returns 503 | Caused by a usage-limit pause, a policy action, or a platform incident, not by idleness. |
| Deployment deleted | Old deployments expire after 30 days on Hobby, but the deployment holding the production alias is exempt from retention. |

Real risks, in order:

1. Hobby has no uptime guarantee. The Terms allow Vercel to disable or remove a Hobby project "with or without notice" and to terminate accounts inactive for an "extended period" that is not defined. This is discretionary, not an automatic timer, but it means no free-tier project can be guaranteed permanent.
2. Exceeding a Hobby quota, especially Fluid active CPU, can pause the deployment. The Hobby wait is 30 days for that feature. The card's usage is tiny, but a traffic spike or abuse could burn quota.
3. Cold starts after long idle periods. The URL works, but the first request is slower.
4. Production Deployment Protection switched on. GitHub then receives an HTML login page instead of an SVG.

Mitigations built into this plan:

| Measure | Effect |
|---|---|
| Zero runtime dependencies, small bundle | Keeps cold start low |
| Fluid compute enabled | Bytecode caching and production pre-warming |
| 1-hour CDN cache | Most requests never invoke the function |
| `GET /api/health` returning `{ "ok": true }` | Cheap probe with no GitHub calls |
| Daily Vercel Cron hitting `/api/health` | Produces activity even with no visitors; Hobby allows one run per day |
| External uptime monitor every 10-15 minutes (optional, recommended) | Detects a real pause and creates steady low-volume traffic |
| Source kept in git, one-command redeploy | Recovery in minutes if Vercel ever removes the project |
| Static `github-stats.svg` served from `public/` | Manual fallback for the README if the function is unavailable; frozen, not live |
| Deployment checklist | Prevents the avoidable "login page instead of image" failure |

What is not promised: a Hobby project cannot be made permanently immune to Vercel's discretionary removal. The goal is to make removal unlikely, observable, and quick to restore. If permanent uptime becomes a hard requirement, the options are Vercel Pro or a second host (for example Cloudflare Workers free tier) serving the same handler.

The daily cron is a weak keepalive by itself (one request per day). Its real value is a scheduled smoke test that proves the deployment still serves and writes a runtime log. Pair it with an external monitor for actual downtime detection.

---

## 7. Architecture

```text
README.md
  <img src="https://project.vercel.app/api/card?user=nashzhee404">
        |
        v
Vercel CDN  -- HIT --> cached SVG (1h fresh, 24h SWR)
        |
      MISS
        v
Vercel Function  api/card.ts
        |
        +--> validate user
        +--> parallel fetch:
        |      GitHub /users/{user}
        |      GitHub /users/{user}/repos
        |      GitHub search/commits
        |      GitHub search/issues (PRs)
        |      GitHub repo languages (capped)
        |      jogruber contributions calendar
        +--> compute streaks, active days, grid, language shares
        +--> render SVG string
        +--> return image/svg+xml + cache headers
```

Request lifecycle:

1. Parse and validate `user`. Reject malformed input with an error SVG.
2. Normalize case for cache locality; keep the display login from the API response.
3. Start all independent upstream calls at once with per-call timeouts.
4. Settle each call independently. A failed tile degrades to `--`, not a failed card.
5. Build the data model.
6. Render the SVG.
7. Set content, cache, security, and CORS headers.
8. Return 200 even for user-facing errors, so README images always render something.

---

## 8. Folder structure

```text
github-stats-vercel/
├── PLAN.md
├── README.md                     generated at implementation (11-section web format)
├── package.json                  dev deps only; zero runtime deps
├── tsconfig.json                 strict, ES2022, NodeNext resolution
├── vercel.json                   function config, rewrite, static headers
├── .gitignore
├── .env.example                  GITHUB_TOKEN=
├── api/
│   ├── card.ts                   request handler, orchestration, headers
│   └── health.ts                 liveness probe, no GitHub calls
├── lib/
│   ├── config.ts                 constants, cache TTLs, limits
│   ├── types.ts                  CardData, ContributionDay, Repo, ApiError
│   ├── validate.ts               username grammar, query parsing
│   ├── github.ts                 REST client, token handling, timeouts
│   ├── contributions.ts          calendar fetch, grid, streaks, active days
│   ├── languages.ts              byte totals, top six, percentages
│   ├── svg/
│   │   ├── theme.ts              colors, fonts, level fills, language palette
│   │   ├── escape.ts              XML text escaping
│   │   ├── tiles.ts              five stat tiles
│   │   ├── heatmap.ts            53 columns, scan overlay
│   │   ├── languages.ts          bar, labels, empty state
│   │   ├── error-card.ts         compact error card
│   │   └── render.ts             full document assembly
│   └── semaphore.ts              upstream concurrency cap, single-flight
├── public/
│   ├── github-stats.svg          frozen fallback snapshot, not live data
│   ├── index.html                preview page
│   ├── app.js                    vanilla JS, no build
│   └── style.css
├── tests/
│   ├── validate.test.ts
│   ├── contributions.test.ts
│   ├── render.test.ts
│   ├── card-route.test.ts
│   └── fixtures/
│       ├── nashzhee404.json      captured API payloads for the golden card
│       └── mylofbit404.json          payloads with language data
└── scripts/
    └── screenshot.mjs            dev-only static SVG to PNG for visual checks
```

Python-to-TypeScript mapping:

| Existing (`sync_stats.py`) | New module |
|---|---|
| `fetch_user`, `fetch_repos`, `fetch_search_count`, `fetch_languages` | `lib/github.ts` |
| `fetch_contributions`, `build_calendar` | `lib/contributions.ts` |
| `LEVEL_FILLS`, `LANG_COLORS`, `STYLE` | `lib/svg/theme.ts` |
| `render_tile` | `lib/svg/tiles.ts` |
| `render_column`, `SCAN_OVERLAY` | `lib/svg/heatmap.ts` |
| `render_languages` | `lib/svg/languages.ts` |
| `render_svg` | `lib/svg/render.ts` |
| `main()` prompt loop | Dropped. Replaced by `api/card.ts` plus the preview page. |

---

## 9. Endpoint contract

### Request

```http
GET /api/card?user=nashzhee404 HTTP/1.1
Host: <project>.vercel.app
```

```http
GET /card?user=nashzhee404 HTTP/1.1
```

| Parameter | Required | Rules |
|---|---|---|
| `user` | yes | 1-39 chars, `^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$`, no consecutive or trailing hyphens |
| `v` | no | 1-32 chars, ignored by the renderer, used only to bust GitHub/camo caches |

Methods: `GET` and `HEAD`. Everything else returns `405` with `Allow: GET, HEAD`.

### Success response

```http
HTTP/1.1 200 OK
Content-Type: image/svg+xml; charset=utf-8
Cache-Control: public, max-age=300, s-maxage=3600, stale-while-revalidate=86400, stale-if-error=86400
Vercel-CDN-Cache-Control: max-age=3600, stale-while-revalidate=86400
X-Content-Type-Options: nosniff
Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'
Access-Control-Allow-Origin: *
X-Robots-Tag: noindex
```

Body: the full animated SVG, 840x384, roughly 54 KB uncompressed, gzip/brotli applied by Vercel.

### Error behavior

| Case | Status | Body | Cache |
|---|---|---|---|
| Missing or malformed `user` | 400 | Error SVG: "Add ?user=username" / "Invalid username" | `s-maxage=60` |
| Unknown GitHub user | 200 | Error SVG: "User not found" | `s-maxage=300` |
| GitHub rate limit | 200 | Error SVG: "GitHub rate limit, try later" | `s-maxage=60` |
| Contributions API down | 200 | Card with `--` contributions and empty heatmap | `s-maxage=300` |
| One stat call fails | 200 | Card with `--` for that tile | `s-maxage=300` |
| Unexpected exception | 200 | Generic error SVG | `s-maxage=60` |
| Non-GET/HEAD | 405 | Empty | `no-store` |

Errors still return SVG because a JSON error body in an `<img>` tag becomes a broken image in the README. Real error details go to Vercel runtime logs only, never into the SVG.

### Health endpoint

```http
GET /api/health
```

Returns `200` with `application/json` body `{"ok":true,"service":"github-stats-card"}` and `Cache-Control: no-store`. It performs no GitHub calls and accepts no parameters. It exists for the daily cron and for external uptime monitors. `HEAD` is allowed; other methods return `405`.

---

## 10. Data layer

### Sources

| Data | Source | Notes |
|---|---|---|
| Login, followers, public repos | `GET https://api.github.com/users/{user}` | Case-canonical login comes from here |
| Owned repos, stars, sizes | `GET https://api.github.com/users/{user}/repos?per_page=100&type=owner&page=n` | Paginate to 300 repos, 3 pages max |
| Commit count | `GET https://api.github.com/search/commits?q=author:{user}&per_page=1` | `total_count`, all-time authored |
| PR count | `GET https://api.github.com/search/issues?q=author:{user}+type:pr&per_page=1` | `total_count`, all-time authored |
| Language bytes | `GET {repo.languages_url}` for up to 10 non-fork repos by size | Concurrency 4 |
| Contribution calendar | `GET https://github-contributions-api.jogruber.de/v4/{user}?y=last` | Daily counts and levels |
| Calendar source | `https://github-contributions-api.jogruber.de/v4/{user}?y=last` | Public, no token; contributions degrade if unavailable |

Headers on every GitHub call:

```http
Accept: application/vnd.github+json
X-GitHub-Api-Version: 2022-11-28
User-Agent: github-stats-card-vercel
Authorization: Bearer <GITHUB_TOKEN>   (only when configured)
```

### Field mapping

| Card element | Field | Computation |
|---|---|---|
| Contributions tile | `total.lastYear` | Fallback: sum of calendar counts in window |
| Commits tile | `search/commits.total_count` | `--` on failure |
| Pull requests tile | `search/issues.total_count` | `--` on failure |
| Stars tile | sum of `stargazers_count` | Owned, non-fork repos only |
| Followers tile | `user.followers` | Direct |
| Streak label | calendar | Current streak |
| Longest streak | calendar | Longest run in the 12-month window |
| Active days | calendar | Days with count > 0 in window |
| Heatmap | calendar `level` | Clamped 0-4 |
| Language bar | language byte totals | Top six, percentage of summed bytes |

### Rules

- Never fetch a URL supplied by the client. Language URLs come from the GitHub API response and are checked against host `api.github.com` before use.
- Cap repo pagination at 3 pages (300 repos). Larger accounts get a valid card with stars and languages computed from that set.
- Cap language lookups at 10 repos. This bounds a cold render at roughly 17 upstream calls.
- Use `Promise.allSettled`. No single optional source can fail the whole card.
- Per-call timeout: 8 seconds via `AbortSignal.timeout`. A 20 second global handler deadline bounds total upstream time; `maxDuration` is 30 seconds.
- Cache the normalized username -> rendered SVG in a module-level Map with a 5-minute in-instance TTL. This absorbs bursts that slip past the CDN and dedupes concurrent renders of the same user.
- Upstream concurrency cap: 4 simultaneous requests per instance.

### Token behavior

Without `GITHUB_TOKEN`:

- Profile, repos, and languages work within the 60 req/hour unauthenticated limit.
- Search endpoints allow 10 req/min unauthenticated; a cold render uses 2.
- Under shared Vercel egress, 403 rate limiting is likely during traffic spikes.
- The endpoint still returns a valid card when calls succeed, and a clear error card when they do not.

With `GITHUB_TOKEN`:

- 5,000 req/hour, 30 search req/min.
- No extra contribution-calendar fallback; the public contributions API is always the calendar source.
- Recommended scopes: fine-grained token, public repositories read-only. No write scopes. Never expose it to the browser.

---

## 11. Contributions and streak algorithm

Input: array of `{ date: "YYYY-MM-DD", count: number, level: 0-4 }` for the last 12 months.

1. Build a `Map<date, count>`.
2. Determine `today` as the maximum date present in the payload, not the server clock. This keeps the streak and grid stable across timezones and Vercel regions.
3. Compute the current week start as the Sunday on or before `today`.
4. Grid start = current week start minus 52 weeks. Grid is 53 columns x 7 rows, Sunday-first.
5. Fill each cell from the map by day offset. Out-of-window days stay level 0.
6. Current streak: start at `today`. If today has count 0, start at yesterday, so an in-progress day does not break the streak. Walk backwards while count > 0.
7. Longest streak: walk dates in ascending order inside the window, count consecutive days with count > 0.
8. Active days: count days in `[gridStart, today]` with count > 0.
9. Contributions total: use `total.lastYear` when present and positive; otherwise sum the window.

Edge cases covered by tests:

- Today count 0, yesterday count > 0: streak continues.
- Single active day.
- Gap in the middle resets the run.
- Streak crossing a month and a year boundary.
- Empty calendar: all zeros, 0 streak, `--` contributions.
- Payload with duplicate dates: last value wins.
- `today` at a week boundary.

The longest-streak label means longest within the last 12 months, because that is the window the public calendar provides. This matches the current card.

---

## 12. SVG renderer

Pure functions only. No DOM, no external libraries, no fonts downloaded.

### Invariants

| Item | Value |
|---|---|
| Canvas | `width="840" height="384" viewBox="0 0 840 384"` |
| Background | `#0b1012`, 0.5px inset rect, rx 14, 9% white border |
| Tile row | y=46, height 74, width 150.4, x = 24, 184.4, 344.8, 505.2, 665.6 |
| Tile value | 26px, `#f3f4f6` |
| Tile label | 10.5px, 62% white |
| Heatmap | x=24, y=160, 12px cells, 15px pitch, 53 x 7 |
| Level fills | 0: 14% white, 1: `#2459c6`, 2: `#3872d7`, 3: `#4c8ce9`, 4: `#60a5fa` |
| Language bar | x=24, y=308, 792 x 8, rx 4, clipped reveal |
| Language labels | 3 columns x 2 rows: (24,338), (293,338), (557,338), (24,355.5), (293,355.5), (557,355.5) |
| Fonts | system stacks only: JetBrains Mono/SFMono/Consolas/Menlo and Segoe UI/Inter/system sans |
| Animations | SMIL only, no scripts |

### Animation timeline (unchanged)

| Element | Start | Duration |
|---|---|---|
| Tile 1 | 0.200 | 0.50s |
| Tile 2 | 0.310 | 0.58s |
| Tile 3 | 0.394 | 0.66s |
| Tile 4 | 0.459 | 0.74s |
| Tile 5 | 0.512 | 0.82s |
| Heatmap column n | 0.529 + 0.0075n | 0.85 + 0.015n |
| Scan overlay fade | 0.800 of 2.0s | repeat 12s, discrete |
| Language reveal | 0.714 | 1.40s, bar clip 2.0s at 0.500 |

### Text and escaping

- Every dynamic string passes through `escapeXml`: username, language names, aria-label. `& < > " '` are escaped.
- Username is additionally validated before it reaches the renderer.
- Numbers use `toLocaleString("en-US")` for the comma format.
- Language names truncate at 18 characters with `...`.
- The streak label pluralizes only above 1: `1 DAY STREAK`, `0 DAYS STREAK`, `38 DAYS STREAK`.
- The status dot x-position derives from the streak label length, matching the current formula (7.5px per character + 11px offset from x=816).
- `role="img"` and a full `aria-label` with contributions, streak, and stars.
- No `<script>`, no `<foreignObject>`, no external `<image>`, no remote font.

### Error card

A smaller variant of the same visual language: dark card, 840x384, one short message and a hint. It uses the same theme constants so failures still look like the product.

### 12.1 SVG lifecycle on the free tier

No SVG file is written or stored on Vercel. `api/card.ts` builds the document as a string in the function's memory and returns it. Nothing touches the filesystem, which matters because Vercel Functions have an ephemeral, effectively read-only filesystem outside `/tmp`. A runtime that tried to save `github-stats.svg` to disk would either fail or lose the file when the instance is recycled.

Where the SVG exists:

| Stage | Location | Lifetime |
|---|---|---|
| Render | Function memory | Milliseconds |
| Edge cache | Vercel CDN | 1 hour fresh, 24 hours stale-while-revalidate |
| GitHub image proxy | GitHub camo | Controlled by GitHub |
| Browser | Browser memory/disk | 5 minutes (`max-age=300`) |
| Static fallback | `public/github-stats.svg` | Until the file is manually replaced |

Size and free-tier fit:

| Limit | Hobby value | This SVG |
|---|---|---|
| Function response body | 4.5 MB | ~54 KB uncompressed |
| Compressed transfer | n/a | ~8-12 KB with gzip/brotli |
| Function bundle | 250 MB uncompressed | well under 5 MB |
| Static file upload | 100 MB | ~54 KB |
| Fast Data Transfer | 100 GB / month | ~5.4 GB at 100,000 views |
| CDN requests | 1,000,000 / month | one per image view, cache hit or miss |
| Function invocations | 1,000,000 / month | only on cache miss |
| Image Optimization | 5,000 transformations | not used, the SVG is served directly |

What this means in practice:

- The card updates because the function re-renders, not because a file is overwritten. There is no stale file to replace and no commit per update.
- A design change is a code deploy. A data change is the next request. An account change is a query parameter.
- The edge cache is not durable storage. If it is evicted, the next request simply renders again.
- If GitHub fails, `stale-if-error` can keep the last good card for up to 24 hours. If there is no cached copy, the error card is returned.
- `public/github-stats.svg` is a frozen snapshot for manual fallback only. It never updates and is not referenced by the live embed.
- Vercel's Image Optimization does not run on this route, so the 5,000 transformations quota is untouched.

---

## 13. Caching and rate limiting

### Cache layers

| Layer | TTL | Purpose |
|---|---|---|
| Browser | 300s | Reasonable freshness without hammering |
| Vercel CDN | 3600s fresh, 86400s SWR | One render per user per hour |
| In-instance Map | 300s | Dedupe bursts and concurrent requests |
| GitHub conditional requests | not used | Adds complexity; CDN covers it |

`stale-if-error` keeps the last good card visible for 24 hours if GitHub or the function fails.

Cache key is the full query string, so different `user` values never collide. `v` deliberately produces a new key to bypass stale entries at GitHub's image proxy. Usernames are case-insensitive on GitHub, so `?user=Foo` and `?user=foo` are separate cache entries that render the same data; documented, not "fixed", because redirects add latency to image loads.

### GitHub protection

- Per-instance concurrency semaphore of 4.
- Single-flight map keyed by normalized username: concurrent requests for the same user share one upstream fetch.
- Hard caps: 3 repo pages, 10 language requests.
- Search calls are only 2 per render.
- On 403/429 with `x-ratelimit-remaining: 0`, stop retrying and return the rate-limit error card immediately.
- One retry with 250ms backoff for 5xx and network errors only. No retry on 4xx.

### GitHub image proxy (camo)

GitHub proxies README images through camo and applies its own cache. Updating stats may lag behind the endpoint even when the Vercel cache has expired. The documented escape hatch is adding or incrementing `&v=` in the README URL. The plan does not promise instant refresh inside GitHub beyond what camo allows.

---

## 14. Security

| Risk | Control |
|---|---|
| SVG/XML injection via username | Strict regex validation plus XML escaping |
| SVG/XML injection via language names | API-sourced values are still escaped; names truncated |
| Header injection | Only fixed header values; no user input in headers |
| SSRF | Only fixed GitHub hosts and jogruber host. Language URLs must match `api.github.com` |
| Token leak | Server-only env var. Never returned, logged, or embedded in SVG |
| Script execution in SVG | No scripts, no event handlers, no foreignObject. CSP `default-src 'none'` |
| Clickjacking / embedding | SVG is an image; no HTML framing concerns |
| Abuse via random usernames | Validation, 1-hour CDN cache, concurrency cap, per-instance dedupe |
| Error detail leakage | Generic messages in SVG; details only in runtime logs |
| Cache poisoning | Cache key is the exact query string; output depends only on validated input and upstream data |
| Token scope escalation | Fine-grained public-read token only; documented as such |

The endpoint is intentionally public and unauthenticated. It serves public profile data and must load from a README `<img>` without cookies or auth. Deployment Protection must stay off for the production alias, otherwise GitHub receives a login page instead of an SVG.

---

## 15. Preview page

`public/index.html`, plain HTML/CSS/JS served as-is, no framework.

Behavior:

1. Username input, no placeholder account name, never a hardcoded production username.
2. `Load card` button and Enter key both render `img.src = "/api/card?user=" + encodeURIComponent(value)`.
3. Shows the card at up to 840px wide, responsive below that.
4. Shows the exact README embed line in a readonly code block with a Copy button.
5. `Open raw SVG` link.
6. Status line with `aria-live="polite"`: loading, loaded, or error.
7. Empty input shows an inline message, not a request.
8. Dark theme by default, `prefers-color-scheme` respected, readable contrast, visible focus rings.
9. No external fonts, no analytics, no cookies.

The page is a convenience surface. The API is the product.

---

## 16. Configuration

### Environment variables

| Variable | Required | Scope | Purpose |
|---|---|---|---|
| `GITHUB_TOKEN` | Recommended | Production, Preview, Development | Raises GitHub API limits for upstream GitHub requests |

No other environment variables are required. Cache TTLs, caps, and colors are code constants in `lib/config.ts` so the deployed behavior is reproducible from the repo.

### `vercel.json`

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "fluid": true,
  "functions": {
    "api/card.ts": {
      "maxDuration": 30
    }
  },
  "rewrites": [
    { "source": "/card", "destination": "/api/card" }
  ],
  "crons": [
    { "path": "/api/health", "schedule": "17 3 * * *" }
  ]
}
```

`maxDuration` 30s is a safety ceiling, not a target. The handler aborts upstream calls at 8s each and applies a 20s global deadline so it finishes under 30s. Memory is managed by the platform on Active CPU billing, so no memory setting is declared.

### `package.json`

- `engines.node`: `26.x`
- Runtime dependencies: none
- Dev dependencies: `typescript`, `@types/node`, `tsx`, `vitest`, all pinned to exact versions
- Vercel request and response types are declared locally in `lib/vercel.ts`, so the project carries no Vercel SDK package and no SDK advisories
- The Vercel CLI is not a dependency; scripts invoke `npx --yes vercel`
- Scripts: `dev`, `typecheck`, `test`, `deploy`, `deploy:prod`

### `.env.example`

```text
GITHUB_TOKEN=
```

The real `.env.local` is gitignored (`.env*.local`) and excluded from Vercel uploads. The token is added to Vercel with `npx vercel env add`, not committed.

---

## 17. Local development

```bash
cd /Users/gilber/Downloads/test8/github-stats-vercel
npm install
cp .env.example .env.local        # optional: paste a token
npx vercel dev             # http://localhost:3000
```

Local checks:

```bash
curl -sI "http://localhost:3000/api/card?user=nashzhee404"
curl -s  "http://localhost:3000/api/card?user=nashzhee404" | head -c 200
npm run typecheck
npm test
```

`npx vercel dev` serves both the static preview page and the function with the same routing as production.

---

## 18. Deployment

The workspace is not a git repository, so the primary path is CLI deployment.

### First deploy

```bash
cd /Users/gilber/Downloads/test8/github-stats-vercel
npm install
npx vercel link             # choose personal scope, project name
npx vercel env add GITHUB_TOKEN production   # optional, recommended
npx vercel deploy           # preview URL, verify first
npx vercel deploy --prod    # public production URL for README
```

The user explicitly wants a public production endpoint, so the production deploy is part of the approved scope. Preview comes first to verify, then production.

### Verification after deploy

```bash
curl -sI "https://<project>.vercel.app/api/card?user=nashzhee404"
curl -s  "https://<project>.vercel.app/api/card?user=nashzhee404" | head -c 200
curl -sI "https://<project>.vercel.app/api/card?user=nashzhee404" | grep -i x-vercel-cache
```

Expected: `200`, `content-type: image/svg+xml`, 840x384 in the body, and `HIT` on the second request.

### Checklist

- [ ] Production deployment protection is off; the URL loads without login.
- [ ] `GITHUB_TOKEN` is set for Production if provided.
- [ ] No secret is visible in build logs.
- [ ] Preview page loads and renders a card.
- [ ] `vercel inspect <url>` shows a successful build.
- [ ] `GET /api/health` returns 200 and the daily cron appears in the project's Cron Jobs settings.
- [ ] The Hobby usage page shows large headroom on invocations, transfer, and active CPU.

### Git-based alternative

Push the folder to a personal GitHub repo and import it in Vercel. Hobby cannot connect projects to repositories owned by GitHub organizations; a personal repo avoids that limit. This path is optional and only if the user wants automatic deploys on push.

### Custom domain

Not required. The free `*.vercel.app` domain is stable and public. A custom domain can be added later without code changes.

---

## 19. Using the card

### README.md

```html
<img src="https://<project>.vercel.app/api/card?user=nashzhee404" width="840" height="384" alt="GitHub stats for nashzhee404">
```

Markdown-only variant, without width control:

```markdown
![GitHub stats for nashzhee404](https://<project>.vercel.app/api/card?user=nashzhee404)
```

### Switching accounts

Change one value:

```text
?user=nashzhee404  ->  ?user=mylofbit404
```

No redeploy, no file regeneration, no code edit, no environment variable. The next request renders the new account.

### Forcing a refresh inside GitHub

```text
https://<project>.vercel.app/api/card?user=nashzhee404&v=2
```

Increment `v` when GitHub's image proxy serves an old copy. This is a cache-buster only; the function ignores it.

---

## 20. Testing

### Unit tests (Vitest)

| Area | Cases |
|---|---|
| Username validation | valid, uppercase, 39 chars, 40 chars, leading hyphen, trailing hyphen, double hyphen, spaces, unicode, empty, `../`, `<script>` |
| Calendar | grid is 53x7, Sunday-first, correct offset, empty payload, duplicate dates, out-of-window dates |
| Streaks | today zero, single day, gap reset, year boundary, longest run, zero activity |
| Languages | byte totals, top six, percentages sum to 100, empty state, unknown language fallback color |
| Render | 371 heatmap rects, 5 tiles, 840x384, escaped username, escaped language, aria-label numbers, no `<script>` |
| Headers | cache value, content type, CSP, CORS, 405 Allow |

### Route tests

Mock `global.fetch` with fixtures:

- happy path returns 200 and `image/svg+xml`
- unknown user returns 200 with an error SVG
- rate limit returns 200 with a rate-limit SVG and `s-maxage=60`
- contributions failure returns a card with `--` contributions
- language failure returns the empty language state
- missing `user` returns 400 SVG
- POST returns 405
- HEAD returns headers and no body
- token is sent in the upstream `Authorization` header and never appears in the response body

### Golden fixture

`tests/fixtures/nashzhee404.json` captures the real API responses used for the current verified card. The renderer must reproduce:

```text
3,186 contributions | 317 commits | 100 PRs | 0 stars | 1 follower
38 DAYS STREAK | LONGEST STREAK 38 | 95 ACTIVE DAYS
No public language data
371 heatmap cells
```

### Visual checks

`scripts/screenshot.mjs` strips SMIL nodes and renders the static SVG to PNG with headless Chrome at exactly 840x384. Used to compare against the current card during the port. Not part of the deployed bundle.

### Manual matrix

| Username | What it proves |
|---|---|
| `nashzhee404` | Golden values, empty language state |
| `mylofbit404` | Language bar and percentages |
| `torvalds` | Multi-page repo list, large star counts |
| `NashZhee404` | Case handling |
| `this-user-does-not-exist-xyz-123` | Error card |
| `not a user!` | Validation error |
| 39-character login | Boundary |
| New account with no repos | Zero-state rendering |

### Performance checks

- Warm CDN hit: under 200ms.
- Cold render with token: target under 2s, ceiling 5s.
- Response size: 50-60 KB uncompressed, under 12 KB compressed.
- Second request within an hour: `x-vercel-cache: HIT`.

---

## 21. Acceptance criteria

The implementation is done when all of these are true:

1. `GET /api/card?user=nashzhee404` returns 200 with `image/svg+xml` and a valid 840x384 SVG.
2. `GET /api/card?user=mylofbit404` returns a different card with that account's real data.
3. Changing only `user=` switches accounts; there is no other edit.
4. No GitHub username and no stat value is hardcoded in production source.
5. The project contains no Python files.
6. The card preserves the five tiles, 53x7 heatmap, streak indicator, language bar, and animations.
7. The card renders correctly inside an `<img>` tag, not just as a standalone file.
8. Invalid and unknown users return an error SVG, never JSON or a broken image.
9. The endpoint works without `GITHUB_TOKEN` when GitHub quota allows, and better with it.
10. A repeated request within the cache window is served from the CDN.
11. The response includes the security and cache headers in section 9.
12. The preview page loads, renders, and copies the embed line.
13. Unit and route tests pass; `tsc --noEmit` passes.
14. The deployment is public on Hobby with no login wall.
15. `README.md` documents the embed URL, account switching, and cache busting.
16. `GET /api/health` returns 200 JSON without calling GitHub, and the daily cron is registered on the deployment.
17. `PLAN.md` and the final README document idle behavior, the Hobby removal risk, and the recovery steps.
18. `public/github-stats.svg` exists as a frozen fallback and is documented as non-live.

---

## 22. Risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| GitHub unauthenticated rate limit on shared Vercel IPs | Medium | Partial card or error card | Set `GITHUB_TOKEN`; 1h CDN cache; rate-limit error card |
| jogruber contributions API changes or goes down | Low | Missing heatmap and streak | Partial card with `--`; no secondary calendar source |
| GitHub camo caches an old card | Medium | Stale stats in README | Document `&v=` cache buster; camo expiry is outside our control |
| Vercel Deployment Protection enabled | Low | GitHub gets HTML instead of SVG | Deployment checklist; verify with `curl` |
| Cold start adds latency | Medium | Slower first paint | Zero runtime deps, small bundle, 1h CDN cache |
| Hobby active CPU exceeded under viral traffic | Low | Throttling or notice | ~50ms CPU per render; cache absorbs views |
| SVG output drifts from the approved design | Medium | Visual regression | Golden fixture plus 840x384 screenshot comparison |
| Repo pagination cap hides stars/languages for huge accounts | Low | Undercounted values | Documented 300-repo cap; acceptable for a profile card |
| Random-username abuse burns GitHub quota | Low | Rate limit for real users | Validation, CDN cache, single-flight, concurrency cap |
| Token leaks into logs | Low | Credential exposure | Server-only handling, no logging of headers, generic error bodies |
| Vercel Hobby is non-commercial only | Low | Plan compliance | Personal profile card, no ads, no paid product |
| Hobby project removed at Vercel's discretion, or account treated as inactive | Low | URL stops serving | Daily cron, optional uptime monitor, git source, one-command redeploy, static SVG fallback |
| Hobby quota pause, especially Fluid active CPU | Low | `503 DEPLOYMENT_PAUSED` until the quota window resets | CDN cache, request caps, token, monitor alert, usage review |

---

## 23. Out of scope

- GitHub Actions or scheduled regeneration.
- Any Python runtime or Python file.
- A database, KV store, or persisted stats.
- Authentication, accounts, or per-user settings.
- Multiple card themes, layouts, or sizes.
- Private contribution counts beyond what public APIs expose.
- GitHub Enterprise or self-hosted GitHub.
- A custom domain.
- Analytics, cookies, or tracking.
- Internationalization.
- Live browser-side data fetching.

---

## 24. Implementation phases

| Phase | Work | Output |
|---|---|---|
| 1 | Scaffold: package.json, tsconfig, vercel.json, env example, gitignore | Installable project |
| 2 | Data layer: validation, GitHub client, contributions, languages, fixtures | Typed data model with tests |
| 3 | SVG port: theme, tiles, heatmap, languages, error card, renderer | Pixel-matched card generator |
| 4 | API routes: card orchestration, health probe, caching, headers, degradation, logging | Working `/api/card` and `/api/health` |
| 5 | Preview page: input, image, copy embed, states | Usable local preview |
| 6 | Tests and visual comparison against `github-stats.svg` | Passing suite, verified render |
| 7 | Deploy preview, verify, deploy production, verify public access and cron registration | Live URL |
| 8 | README with the 11-section web format, usage, switching, cache busting | Project documentation |

No phase starts until this plan is approved.

---

## 25. Decisions needed before implementation

Defaults are listed first; say "go" to accept all of them.

1. Folder and Vercel project name: `github-stats-vercel`.
2. Include the preview page: yes.
3. Deploy tokenless first, then add `GITHUB_TOKEN` if available: yes.
4. Keep the current design and tile labels exactly as they are: yes.
5. Deploy path: Vercel CLI from this folder, not a GitHub import: yes.
6. Daily `/api/health` cron plus an optional external uptime monitor: yes.

If any default is wrong, name the change. Otherwise approval of this document is the build signal.
