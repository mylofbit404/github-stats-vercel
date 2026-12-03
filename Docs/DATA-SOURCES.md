# Data Sources

All card values come from public APIs at request time. No statistics are stored in the repository and no username is compiled into the code.

## Sources

| Source | Endpoint | Fields used | Auth |
|--------|----------|-------------|------|
| GitHub profile | `GET https://api.github.com/users/{login}` | `login`, `followers` | Optional token |
| GitHub repositories | `GET https://api.github.com/users/{login}/repos?per_page=100&page={n}&type=owner` | `name`, `fork`, `size`, `stargazers_count`, `languages_url` | Optional token |
| GitHub commit search | `GET https://api.github.com/search/commits?q=author:{login}&per_page=1` | `total_count` | Optional token |
| GitHub pull request search | `GET https://api.github.com/search/issues?q=author:{login} is:pr&per_page=1` | `total_count` | Optional token |
| GitHub languages | `GET {languages_url}` for selected repositories | Language name to byte count | Optional token |
| Contributions calendar | `GET https://github-contributions-api.jogruber.de/v4/{login}?y=last` | `contributions[].date`, `.count`, `.level`, `total.lastYear` | None |

Every GitHub request sends `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28`, and a fixed user agent. The token, when present, is sent as `Authorization: Bearer {token}` to `api.github.com` only.

## Selection rules

### Repositories

- The first three pages of 100 repositories are read, for a maximum of 300.
- Only repositories owned by the user are requested (`type=owner`).
- Stars are summed across non-fork repositories only.
- Forked repositories are excluded from stars and from language analysis.

### Languages

- Candidate repositories must be non-fork, have a non-zero size, and expose a `languages_url`.
- Candidates are sorted by repository size, largest first.
- At most ten language lookups run per card.
- Bytes are summed per language across those repositories.
- Percentages are calculated against the total bytes of all collected languages, not against the top six only.
- The card displays at most six languages, largest first.

### Contributions

- The contributions API returns a rolling year of daily entries.
- `total.lastYear` is preferred for the contributions tile. If it is missing or zero, the sum of in-window daily counts is used.
- The calendar window is 53 weeks of seven days, Sunday first. The last column is the current week.
- The window starts on the Sunday 52 weeks before the current week.
- Current streak counts backward from the latest date in the payload. If that day has no activity, counting starts from the previous day.
- Longest streak is the longest consecutive run inside the window.
- Active days counts days with at least one contribution inside the window.

### Profile

- The canonical `login` returned by GitHub is used for display, so casing matches the account.
- Followers come from the profile endpoint.

## Rate limits

| Limit | Unauthenticated | Authenticated |
|-------|-----------------|---------------|
| REST core | 60 requests per hour per IP | 5,000 requests per hour per token |
| Search | 10 requests per minute per IP | 30 requests per minute per token |

A cold card can use up to three repository pages, two searches, ten language lookups, one profile call, and one contributions call: up to 17 upstream requests. Repository pages are sequential; language lookups run with a concurrency cap of four shared with all other upstream calls.

The GitHub core quota is usually the binding limit because a cold render can use up to 14 core calls. With a token, 5,000 per hour allows roughly 350 cold renders per hour, while the 30 search calls per minute allow about 900. Without a token, the per-IP core limit of 60 is tighter than search. The CDN cache reduces upstream traffic substantially, but a token is strongly recommended for any public deployment.

## Token setup

Either token type works:

- Classic personal access token with no scopes. It can read public data and raises the rate limit.
- Fine-grained token with read-only access to public repositories.

Set the value as `GITHUB_TOKEN` in the Vercel project environment. The code trims the value and treats an empty string as absent. The token is never returned, logged, or written into the SVG.

## Failure behavior

| Source failure | Result |
|----------------|--------|
| Profile 404 | User not found error card |
| Profile 403 or 429 | Rate limit error card |
| Profile other error | Card renders with the requested login and unknown followers |
| Repository error | Stars unknown, language section empty |
| Search error | That tile shows `--` |
| Contributions error | Contributions `--`, empty heatmap, zero streaks |
| Language lookup error | That repository is skipped; a card-level `unavailable` state is shown if no language data remains; `partial` is shown when some lookups fail but totals are available |
| No public code in public repositories | Language state `empty`, shown as "No public language data" |

Partial data is preferred over a failed card. The exception is an unknown or rate limited profile, where an error card communicates the problem more clearly than a card full of dashes.

## Freshness

- GitHub profile, repository, and search data change continuously.
- The contributions API refreshes daily.
- The function caches successful output for five minutes per warm instance.
- The CDN caches each URL for one hour, with a one day stale window.
- GitHub camo caches README images on its own schedule, outside this project's control. Use `&v=` to force a new URL.

## Privacy

Only public profile and public repository data is read. The service stores no user data, sets no cookies, performs no analytics, and returns `X-Robots-Tag: noindex`. The upstream token belongs to the deployer and is never exposed to clients.
