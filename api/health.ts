import type { VercelRequest, VercelResponse } from "../lib/vercel.js";
import { SERVICE_NAME } from "../lib/config.js";

export default function handler(
  req: VercelRequest,
  res: VercelResponse,
): void {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    res.setHeader("Cache-Control", "no-store");
    res.status(405).end();
    return;
  }

  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method === "HEAD") {
    res.status(200).end();
    return;
  }

  res.status(200).send(JSON.stringify({ ok: true, service: SERVICE_NAME }));
}
