# Deployment

The project deploys to Vercel Hobby as static assets plus two Node.js functions. No separate build command or output directory is configured; Vercel compiles the TypeScript functions and serves `public/` statically.

## Prerequisites

- A Vercel account on the Hobby plan.
- Node.js 26.x locally, matching `.nvmrc` and `"engines": {"node": "26.x"}`. The Vercel Project Settings must use the same major version to avoid the override warning.
- npm 10 or newer.
- The Vercel CLI, invoked as `npx vercel` so no global install is required and no CLI packages enter the project dependency tree. No version is pinned, so each run uses the current release; use `npx vercel@<version>` only when a specific release is required.

## Local verification

```bash
cd github-stats-vercel
npm install
npm run typecheck
npm test
```

Optional visual check:

```bash
npm run sample
npm run screenshot
```

The sample script renders the golden fixture to `artifacts/`, and the screenshot script produces 840 by 384 PNGs for comparison. The screenshot script expects Chrome at `/Applications/Google Chrome.app` and the reference file at `../github-stats.svg`.

## First deployment

```bash
npx vercel login
npx vercel
```

The first `npx vercel` run asks to link the directory to a Vercel project. Accept the defaults:

| Prompt | Value |
|--------|-------|
| Set up and deploy | Yes |
| Scope | Your account |
| Link to existing project | No |
| Project name | `github-stats-vercel` or your choice |
| Directory | `./` |
| Build command | Leave empty |
| Output directory | Leave empty |
| Development command | Leave empty |

This produces a preview URL. Verify it before promoting:

```bash
curl -sI "https://your-preview-url.vercel.app/api/card?user=mylofbit404"
curl -s "https://your-preview-url.vercel.app/api/health"
```

Then deploy to production:

```bash
npx vercel deploy --prod
```

## Environment variable

The card works without a token. Add one for production traffic.

1. Create a classic personal access token with no scopes, or a fine-grained token with read-only public repository access.
2. Add it to the project:

```bash
npx vercel env add GITHUB_TOKEN production
npx vercel env add GITHUB_TOKEN preview
```

3. Redeploy so the function receives the new environment:

```bash
npx vercel deploy --prod
```

Environment changes do not apply to existing deployments. A redeploy is required.

For local development, copy `.env.example` to `.env.local` (Vercel's `env pull` writes `.env.local`) and fill the value. `.env`, `.env.local`, and `.env.*.local` are ignored by git and by Vercel's upload; `.env.example` is tracked.

## Project configuration

`vercel.json` contains:

| Key | Value | Effect |
|-----|-------|--------|
| `fluid` | `true` | Enables fluid compute for the functions |
| `functions["api/card.ts"].maxDuration` | `30` | Allows up to 30 seconds for upstream fan-out |
| `rewrites` | `/card` to `/api/card` | Short alias for the card |
| `crons` | `/api/health` at `17 3 * * *` | Daily health invocation at 03:17 UTC |

The Hobby plan runs cron jobs at most once per day and rejects sub-daily schedules; this project uses one daily job.

## Deployment protection

GitHub fetches README images without cookies. Vercel Deployment Protection, including Vercel Authentication, must remain disabled for the production alias. If protection is enabled, GitHub receives a login page instead of an SVG and the card appears broken.

## Verification

```bash
curl -sI "https://your-project.vercel.app/api/card?user=mylofbit404"
```

Expect:

```text
HTTP/2 200
content-type: image/svg+xml; charset=utf-8
cache-control: public, max-age=300, s-maxage=3600, stale-while-revalidate=86400, stale-if-error=86400
access-control-allow-origin: *
x-robots-tag: noindex
```

Check the body:

```bash
curl -s "https://your-project.vercel.app/api/card?user=mylofbit404" | head -c 200
```

Check the health probe:

```bash
curl -s "https://your-project.vercel.app/api/health"
```

Open the preview page in a browser and load a username.

## Custom domain

1. Add the domain in the Vercel dashboard under the project's Domains settings.
2. Point DNS as instructed by Vercel.
3. Wait for the certificate to issue.
4. Verify the card and preview page on the new domain.
5. Update README embeds to the final domain.

## Rollback

List recent deployments in the dashboard, or use:

```bash
npx vercel rollback
```

Promoting a previous deployment restores both functions and static assets. Environment variables are project-level and are not rolled back.

## Hobby plan notes

- Cron jobs run at most once per day; sub-daily schedules are rejected on Hobby. This project uses one daily health job.
- Function duration is configured to 30 seconds, within Hobby limits; `maxDuration` above 300 seconds requires a paid plan. The handler's own 20 second global upstream deadline keeps it under the ceiling.
- Hobby projects are not paused for inactivity; the daily health cron provides a predictable heartbeat and functions scale to zero between requests.
- Runtime logs on Hobby are retained for 1 hour. There is no log drain on Hobby, so ship critical signals to an external sink if you need longer retention.
- Bandwidth and invocation limits apply. The CDN cache is the main protection against unexpected usage.
- Vercel memory is managed by the platform on Active CPU billing. The project sets no memory value, and `vercel.json` contains only the keys listed above.
- The Vercel CLI is not a project dependency. It is fetched on demand by `npx vercel`, so it never appears in the deployment bundle or the dependency audit.
- Vercel may deprecate or change Hobby behavior. The project has no paid services and no database, so recovery consists of redeploying the same directory.

## What is not deployed

- `.vercelignore` excludes `tests/`, `scripts/`, `artifacts/`, `Docs/`, `PLAN.md`, and `README.md` from the upload. Only `public/`, `api/`, `lib/`, and the build manifests are needed at runtime.
- `PLAN.md` is a working document, not part of the runtime.
- No secrets are committed. `.env`, `.env.local`, and `.env.*.local` are ignored by git and by Vercel uploads; `.env.example` is tracked.
