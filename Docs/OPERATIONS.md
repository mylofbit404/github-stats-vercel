# Operations

This is the day two runbook: how to confirm the service is healthy, diagnose failures, and maintain the deployment.

## Health checks

| Check | Command | Expected |
|-------|---------|----------|
| Function routing | `curl -s https://your-project.vercel.app/api/health` | `{"ok":true,"service":"github-stats-card"}` |
| Card headers | `curl -sI "https://your-project.vercel.app/api/card?user=mylofbit404"` | 200, SVG content type, cache headers |
| Card body | `curl -s "https://your-project.vercel.app/api/card?user=mylofbit404" \| head -c 200` | Starts with `<svg` |
| Alias | `curl -sI "https://your-project.vercel.app/card?user=mylofbit404"` | Same as `/api/card` |
| Preview page | Open the root URL in a browser | Form, preview panel, embed panel |

The daily cron at 03:17 UTC calls `/api/health`. A failed cron run appears in the Vercel dashboard under Cron Jobs. The health probe does not call GitHub, so a passing probe proves the deployment and routing, not upstream availability.

## Logs

Function logs are available in the Vercel dashboard under the project's Logs tab, or from the CLI:

```bash
npx vercel logs https://your-project.vercel.app
```

Card failures log one line per failed source:

```text
[card] profile failed: Rate limited by api.github.com
[card] contributions failed: Network request failed: github-contributions-api.jogruber.de
[card] unhandled failure: ...
```

Log lines never include the token, the full upstream body, or stack traces in the response.

## Known platform warnings

- `npm warn Unknown env config "cache-dir"` during a Vercel build comes from `npm_config_cache_dir`, which the Vercel build image injects into the environment. npm 11 and newer report it as an unknown key. The install continues and the deployment succeeds. The setting is not in this repository, so no project change is required.
- `Skipping build cache since Node.js version changed` appears once after changing `engines.node`. The next build with the same Node version reuses the cache.

## What to watch

| Signal | Why it matters | Action |
|--------|----------------|--------|
| 403 or 429 log lines | Upstream quota exhausted | Confirm `GITHUB_TOKEN` is set and valid |
| Rising function duration | Upstream latency or retries | Check GitHub status and contributions API latency |
| CDN cache hit rate | Protects the upstream quota | Keep cache headers intact; avoid per-request unique URLs |
| Error card rate | User-facing failures | Inspect logs, then check upstream status |
| SVG byte size | Unexpected growth | Confirm no debug output or duplicated markup |

## Playbooks

### The card shows "GitHub rate limit"

1. Check whether `GITHUB_TOKEN` exists in the production environment.
2. Verify the token is valid and not expired.
3. Confirm the token is sent: logs should not show repeated 403 lines after a redeploy.
4. Without a token, the limit is 60 core requests per hour per IP and 10 search requests per minute. Shared Vercel egress IPs can exhaust this quickly.
5. Add or rotate the token and redeploy.

### The card shows "User not found"

This is correct for a deleted, renamed, or misspelled login. Confirm the spelling. Renamed accounts return the new canonical login when the old name still resolves.

### Contributions are dashes but other tiles work

The third-party contributions API failed or returned an unexpected shape. Check its status, then retry. The rest of the card is intentionally unaffected.

### Languages show "No public language data"

This means GitHub returned no language bytes for the account's public, non-fork repositories. It is not an error. A hint reads "Public repositories report no code languages."

Possible causes:

- The account has no public, non-fork repositories with language data.
- The only public repositories are forks or empty.
- The repositories contain only prose, configuration, or data that GitHub does not count as code, for example a profile README repository.

Check the account on GitHub. `nashzhee404`, for instance, has only a profile README repository whose languages endpoint returns `{}`, so the state is correct. Accounts with public code render a language bar. See `?user=mylofbit404` for a populated example.

### Languages show "Language data unavailable"

The card rendered, but every GitHub language lookup failed or the repository list could not be read. The header reads "GitHub language lookups failed. Other stats still render." A `(PARTIAL)` marker means some lookups failed but totals from the successful ones are shown. Inspect logs for language lookup failures and check GitHub status.

### All tiles show dashes

The profile request failed for a reason other than 404 or rate limit, for example a network timeout or a 5xx. Check GitHub status. The card degrades instead of returning an error, so the failure is visible mainly in logs.

### The README image is stale

GitHub camo caches images independently. Append or increment `&v=` on the embed URL. The Vercel CDN entry is bypassed because the URL changes.

### The README image shows a Vercel login page

Deployment Protection is enabled. Disable Vercel Authentication for the production alias so GitHub can fetch the SVG anonymously.

### The function returns 500

Check the deployment logs. A 500 usually means the function crashed before rendering, for example an out-of-memory condition or an unhandled error. It can also be a module resolution failure after deployment, such as a missing `.js` extension on a relative ESM import; runtime logs show `ERR_MODULE_NOT_FOUND`, Vercel returns `FUNCTION_INVOCATION_FAILED`, and `npm test` runs `tests/imports.test.ts` to catch it. The requested `npm run typecheck` is clean on a good build. Roll back to the previous deployment, then reproduce locally with `npm test`.

## Token rotation

1. Create a new token with the same scope.
2. Update the environment variable:

```bash
npx vercel env rm GITHUB_TOKEN production
npx vercel env add GITHUB_TOKEN production
```

3. Redeploy to production.
4. Confirm the card renders and logs no 403 lines.
5. Revoke the old token on GitHub.

## Cache management

- The function instance cache expires after five minutes and cannot be purged directly. Redeploying or waiting clears it.
- The CDN cache follows the response headers. To invalidate a single card, change its URL with `&v=` or purge the path in the Vercel dashboard.
- Deploying a new version creates new function instances and typically clears cached function output.

## Capacity planning

| Configuration | Core requests per hour | Search requests per minute | Practical effect |
|---------------|------------------------|----------------------------|------------------|
| No token | 60 per IP | 10 per IP | Fine for a personal README, fragile for public traffic |
| Token | 5,000 per token | 30 per token | Comfortable for a public card with CDN caching |

Each cold render performs two search calls and up to 14 core calls. With a token, the 5,000 per hour core quota allows roughly 350 cold renders per hour, while search allows about 900; core is the tighter constraint. Without a token, the 60 per IP core limit is tighter still. The one hour CDN cache means only unique logins count. The function also applies a best-effort 240 request per minute per client limit, which is a secondary abuse guard, not a substitute for upstream quota.

## Maintenance

- Run `npm run typecheck` and `npm test` before every deploy.
- Review `npm audit` output. The project has no runtime dependencies; the only packages are build and test tooling pinned to exact versions, and the Vercel CLI is fetched by `npx` rather than installed into the tree.
- Update the Node engine and Vercel function runtime together when Vercel changes supported versions.
- Keep `vercel.json` aligned with Vercel's schema at `https://openapi.vercel.sh/vercel.json`.
- Recheck the contributions API response shape occasionally. A schema change degrades the calendar rather than breaking the card.
