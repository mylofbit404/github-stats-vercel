import type { VercelRequest, VercelResponse } from "../lib/vercel.js";
import { errorResult, buildCard } from "../lib/card.js";
import { CACHE_SECONDS } from "../lib/config.js";
import { clientKey, consumeRateLimit } from "../lib/rate-limit.js";
import { withRenderCache } from "../lib/render-cache.js";
import type { CardResult } from "../lib/types.js";
import { parseUserQuery } from "../lib/validate.js";

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
): Promise<void> {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    res.setHeader("Cache-Control", "no-store");
    res.status(405).end();
    return;
  }

  const decision = consumeRateLimit(clientKey(req.headers ?? {}));
  if (!decision.allowed) {
    res.setHeader("Retry-After", String(decision.retryAfterSeconds));
    send(req, res, errorResult("too-many-requests"));
    return;
  }

  const parsed = parseUserQuery(req.query);
  if (!parsed.ok) {
    send(
      req,
      res,
      errorResult(parsed.reason === "missing" ? "missing-user" : "invalid-user"),
    );
    return;
  }

  try {
    const result = await withRenderCache(parsed.user.toLowerCase(), () =>
      buildCard(parsed.user),
    );
    send(req, res, result);
  } catch (error) {
    console.error(
      "[card] unhandled failure:",
      error instanceof Error ? error.message : "unknown error",
    );
    send(req, res, errorResult("unexpected"));
  }
}

function send(
  req: VercelRequest,
  res: VercelResponse,
  result: CardResult,
): void {
  res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
  res.setHeader("Cache-Control", cacheControl(result));
  res.setHeader("Vercel-CDN-Cache-Control", cdnCacheControl(result));
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; style-src 'unsafe-inline'",
  );
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("X-Robots-Tag", "noindex");
  res.setHeader("Content-Length", String(Buffer.byteLength(result.svg, "utf8")));

  if (req.method === "HEAD") {
    res.status(result.status).end();
    return;
  }

  res.status(result.status).send(result.svg);
}

function cacheControl(result: CardResult): string {
  if (result.kind === "card") {
    return (
      `public, max-age=${CACHE_SECONDS.browser}, s-maxage=${result.cacheSeconds}, ` +
      `stale-while-revalidate=${CACHE_SECONDS.staleWhileRevalidate}, ` +
      `stale-if-error=${CACHE_SECONDS.staleIfError}`
    );
  }
  return `public, max-age=${result.cacheSeconds}, s-maxage=${result.cacheSeconds}`;
}

function cdnCacheControl(result: CardResult): string {
  if (result.kind === "card") {
    return (
      `max-age=${result.cacheSeconds}, ` +
      `stale-while-revalidate=${CACHE_SECONDS.staleWhileRevalidate}`
    );
  }
  return `max-age=${result.cacheSeconds}`;
}
