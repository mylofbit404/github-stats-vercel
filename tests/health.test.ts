import { afterEach, describe, expect, it, vi } from "vitest";
import handler from "../api/health.js";
import { installFetch, invoke } from "./helpers.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("GET /api/health", () => {
  it("returns JSON without calling GitHub", async () => {
    const { calls } = installFetch(() => {
      throw new Error("health must not call upstream");
    });

    const res = await invoke(handler);

    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toBe(
      "application/json; charset=utf-8",
    );
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.body).toBe(
      JSON.stringify({ ok: true, service: "github-stats-card" }),
    );
    expect(calls).toHaveLength(0);
  });

  it("answers HEAD without a body", async () => {
    installFetch(() => {
      throw new Error("health must not call upstream");
    });

    const res = await invoke(handler, { method: "HEAD" });

    expect(res.statusCode).toBe(200);
    expect(res.body).toBe("");
  });

  it("rejects other methods", async () => {
    const res = await invoke(handler, { method: "POST" });

    expect(res.statusCode).toBe(405);
    expect(res.headers.allow).toBe("GET, HEAD");
  });
});
