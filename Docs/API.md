# API

Two endpoints are exposed: the card renderer and a health probe.

## Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/card?user={login}` | Render the animated stats card |
| GET | `/card?user={login}` | Alias for `/api/card`, defined as a rewrite |
| HEAD | `/api/card?user={login}` | Same headers as GET, no body |
| GET | `/api/health` | JSON health probe |
| HEAD | `/api/health` | Same headers as GET, no body |

Other methods return 405 with an `Allow: GET, HEAD` header and `Cache-Control: no-store`.

## Card request

```text
GET /api/card?user=mylofbit404
```

### Parameters

| Name | Required | Rules |
|------|----------|-------|
| `user` | Yes | 1 to 39 characters, letters, digits, or single hyphens. Cannot start or end with a hyphen. Repeated values are rejected. |

### Success response

```text
HTTP/1.1 200 OK
Content-Type: image/svg+xml; charset=utf-8
Cache-Control: public, max-age=300, s-maxage=3600, stale-while-revalidate=86400, stale-if-error=86400
Vercel-CDN-Cache-Control: max-age=3600, stale-while-revalidate=86400
Access-Control-Allow-Origin: *
X-Content-Type-Options: nosniff
Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'
X-Robots-Tag: noindex
```

The body is an 840 by 384 SVG with `role="img"` and an `aria-label` describing the login, contributions, streak, and stars.

### Error responses

Errors are SVG cards, not JSON, so an `<img>` embed always shows something readable.

| Condition | HTTP status | Card title | Cache |
|-----------|-------------|------------|-------|
| `user` missing | 400 | No username | `max-age=60, s-maxage=60` |
| `user` invalid | 400 | Invalid username | `max-age=60, s-maxage=60` |
| Client rate limit | 429 | Too many requests | `max-age=60, s-maxage=60`, `Retry-After` |
| GitHub user does not exist | 200 | User not found | `max-age=300, s-maxage=300` |
| GitHub rate limit | 200 | GitHub rate limit | `max-age=60, s-maxage=60` |
| Unhandled failure | 200 | Card unavailable | `max-age=60, s-maxage=60` |

`Vercel-CDN-Cache-Control` mirrors the `s-maxage` value without the browser directive.

### Examples

```text
https://your-project.vercel.app/api/card?user=nashzhee404
https://your-project.vercel.app/api/card?user=mylofbit404
https://your-project.vercel.app/card?user=mylofbit404
```

### README embed

```html
<img
  src="https://your-project.vercel.app/api/card?user=mylofbit404"
  width="840"
  height="384"
  alt="GitHub stats for mylofbit404"
>
```

The width and height attributes reserve layout space and prevent content shift.

### Cache busting

GitHub proxies README images through its own cache. To force a fresh fetch after the card changes, append a version parameter:

```text
https://your-project.vercel.app/api/card?user=mylofbit404&v=2
```

The `v` parameter is ignored by the function but changes the URL, which bypasses both the Vercel CDN entry and the GitHub camo entry.

## Health request

```text
GET /api/health
```

Response:

```json
{"ok":true,"service":"github-stats-card"}
```

Headers:

```text
Content-Type: application/json; charset=utf-8
Cache-Control: no-store
X-Content-Type-Options: nosniff
```

The health probe does not call GitHub. It reports that the function is deployed and routing correctly. Upstream health is observable through card responses and function logs.

## Client rate limiting

The endpoint applies a best-effort in-memory limit of 240 requests per minute per client IP (`x-real-ip`, then the first `x-forwarded-for`, then a shared `unknown` key), with a bounded number of tracked keys. Over-limit requests return HTTP 429 with an SVG error card and `Retry-After`. Because this state lives in each function instance, the limit is a secondary abuse guard; the Vercel CDN and the GitHub upstream quota remain the primary protections. Requests served from the CDN cache do not invoke the function and are not counted. Shared egress, such as GitHub's camo proxy, shares one key.

## Language status

The language section reports one of four states, always with the `TOP LANGUAGES BY CODE SIZE` header. `ok`: colored segments and percentages. `partial`: segments plus `(PARTIAL)` when some language lookups failed. `empty`: "No public language data" when public repositories report no code languages. `unavailable`: "Language data unavailable" when repository or language lookups failed. The account having no public code is not an error; only `unavailable` reflects an upstream problem.

## Behavior notes

- Login comparison is case-insensitive for caching. The rendered login is the canonical spelling returned by GitHub.
- `HEAD` computes the same headers, including `Content-Length`, and sends no body.
- CORS is open because the response is public, read-only, and safe to consume from any origin.
- `X-Robots-Tag: noindex` keeps generated card URLs out of search indexes.
- Responses never include the token, stack traces, or raw upstream error bodies.
