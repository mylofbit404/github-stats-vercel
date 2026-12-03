# Architecture

The project is a single Vercel Function that renders an 840 by 384 animated SVG card from live GitHub data. There is no framework, no database, and no runtime dependency. Vercel compiles the TypeScript functions during deployment; no separate build command or output directory is configured, and static `public/` assets are served as-is.

## Request flow

| Step | Action | Location |
|------|--------|----------|
| 1 | Accept `GET` or `HEAD`, reject other methods with 405 | `api/card.ts` |
| 2 | Validate the `user` query parameter against GitHub login rules | `lib/validate.ts` |
| 3 | Check the per-instance render cache under the lowercased login | `lib/render-cache.ts` |
| 4 | Fan out to GitHub and the contributions API in parallel | `lib/card.ts` |
| 5 | Enrich with language byte counts for the largest repositories | `lib/github.ts` |
| 6 | Build the 53 by 7 calendar, streaks, and active day count | `lib/contributions.ts` |
| 7 | Assemble `CardData` and render the SVG string | `lib/svg/render.ts` |
| 8 | Return the SVG with cache, security, and CORS headers | `api/card.ts` |

The `/card` path is rewritten to `/api/card` in `vercel.json`. The preview page calls the API directly and never reads the frozen fallback file.

## Module map

| File | Responsibility |
|------|----------------|
| `api/card.ts` | HTTP method handling, client rate limiting, cache headers, response sending |
| `api/health.ts` | JSON health probe for the daily cron and external monitors |
| `lib/card.ts` | Orchestration, partial failure handling, error card selection |
| `lib/config.ts` | Dimensions, limits, cache durations, API bases |
| `lib/github.ts` | Typed GitHub client, retries, rate limit detection, language lookup |
| `lib/contributions.ts` | Contribution parsing, grid placement, streak math |
| `lib/languages.ts` | Byte totals, top six selection, percentage calculation |
| `lib/format.ts` | Number formatting, label shortening, day pluralization |
| `lib/validate.ts` | Login validation and query parsing |
| `lib/semaphore.ts` | Bounded concurrency for upstream requests |
| `lib/render-cache.ts` | Five minute in-instance cache with request coalescing, capped at 500 entries |
| `lib/rate-limit.ts` | Best-effort per-client rate limit with bounded key count |
| `lib/svg/*` | Theme, escaping, tiles, heatmap, language bar, error card, renderer |
| `public/*` | Preview page, styles, browser logic, frozen fallback SVG |

## Data flow

The card needs five independent inputs:

1. Profile: canonical login and follower count.
2. Repositories: star totals and language endpoints.
3. Commit search: authored commit count.
4. Pull request search: authored pull request count.
5. Contributions calendar: daily levels, total, streaks, active days.

Profile, repositories, contributions, commits, and pull requests are requested with `Promise.allSettled`, so one slow or failing source does not cancel the others. Language byte counts are requested after repositories resolve because they depend on the repository list.

Each upstream request passes through a semaphore capped at four concurrent requests. A request times out after eight seconds. Network errors and 5xx responses are retried once after 250 ms, but only if a 20 second global handler deadline has not elapsed. Rate limit responses are not retried.

## Caching

| Layer | Duration | Scope |
|-------|----------|-------|
| Browser | 300 seconds | Per URL |
| Vercel CDN | 3600 seconds fresh, 86400 seconds stale while revalidate | Per URL |
| Function instance | 300 seconds | Per warm instance, successful cards only |
| GitHub camo | Outside this project | Per README image URL |

Successful cards are cacheable. Error cards are cached for 60 seconds, except user-not-found cards, which are cached for 300 seconds. Missing and invalid usernames return 400 and are not cached in the function instance.

The CDN cache is the primary scaling mechanism: repeated views of the same login do not reach GitHub. A token is still recommended because unique logins share the upstream quota.

## Failure isolation

| Failed source | Effect on the card |
|---------------|--------------------|
| Client exceeds rate limit | Full error card: too many requests, HTTP 429, `Retry-After` |
| Profile returns 404 | Full error card: user not found, HTTP 200 |
| Profile returns 403 or 429 | Full error card: GitHub rate limit, HTTP 200 |
| Profile fails otherwise | Card renders with the requested login and `--` followers |
| Repositories fail | Stars show `--`, languages show the empty state |
| Commit search fails | Commits show `--` |
| Pull request search fails | Pull requests show `--` |
| Contributions fail | Contributions show `--`, empty heatmap, zero streaks |
| Language lookups fail | Language state `unavailable`, other tiles unaffected; repository failure shows `unavailable`; no public code shows `empty` |

Errors still return SVG because a JSON body inside an `<img>` tag renders as a broken image in a README. Real error details go to function logs only.

## Security model

- The username is validated before any upstream call. Path traversal, markup, spaces, and repeated query parameters are rejected.
- Upstream URLs are constructed from fixed hosts. A URL that does not match the expected HTTPS host is blocked.
- Every user-controlled and upstream-controlled string is XML escaped before it enters the SVG.
- The SVG contains no scripts, no foreign objects, and no external images.
- The response sets `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'`, `X-Content-Type-Options: nosniff`, and `X-Robots-Tag: noindex`. `vercel.json` adds `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, and `Permissions-Policy` to every response, and the preview page sets its own strict CSP.
- `GITHUB_TOKEN` is read from the environment, sent only to `api.github.com`, and never included in a response or a log line.
- The endpoint is public and unauthenticated by design so README images load without cookies.

## Constraints and tradeoffs

- The SVG is generated as a string in memory. Nothing is written to disk, so the function is stateless and safe to scale horizontally.
- The contributions calendar comes from a third-party public API because the GitHub REST API does not expose the contribution graph. If that service is down, the card degrades instead of failing.
- Repository language data is capped at the ten largest non-fork repositories to bound request count and latency. Percentages are computed from those repositories only.
- The card is intentionally fixed at 840 by 384. Responsive behavior belongs to the embedding page, not the SVG.
- The project is ESM. Every relative import uses an explicit `.js` extension because the Vercel Function runtime resolves the compiled JavaScript with Node's ESM loader, which does not infer extensions.
- The in-instance cache is best effort. Vercel may freeze or recycle instances at any time; correctness never depends on the cache.
