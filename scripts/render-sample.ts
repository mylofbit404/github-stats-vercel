import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildCard } from "../lib/card.js";
import type { Fixture } from "../tests/helpers.js";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const login = process.argv[2] ?? "nashzhee404";
const fixturePath = join(root, "tests", "fixtures", `${login}.json`);
const outputDir = join(root, "artifacts");

const fixture = JSON.parse(readFileSync(fixturePath, "utf8")) as Fixture;
const calls: string[] = [];

function reply(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

globalThis.fetch = (async (input: string | URL | Request) => {
  const url = new URL(
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : input.url,
  );
  calls.push(url.href);

  if (url.hostname === "api.github.com") {
    const path = url.pathname.toLowerCase();
    const user = fixture.user.login.toLowerCase();
    if (path === `/users/${user}`) {
      return reply(fixture.user);
    }
    if (path === `/users/${user}/repos`) {
      return reply(fixture.repos);
    }
    if (path === "/search/commits") {
      return reply(fixture.commits);
    }
    if (path === "/search/issues") {
      return reply(fixture.pullRequests);
    }
    if (url.pathname.endsWith("/languages")) {
      return reply(fixture.languages[url.href] ?? {});
    }
    return reply({ message: "Not Found" }, 404);
  }

  if (url.hostname === "github-contributions-api.jogruber.de") {
    return reply(fixture.contributions);
  }

  return reply({ message: "Blocked" }, 400);
}) as typeof fetch;

const card = await buildCard(login);
if (card.kind !== "card") {
  throw new Error(`Rendered an error card: ${card.errorCode}`);
}

mkdirSync(outputDir, { recursive: true });
const livePath = join(outputDir, `${login}-live.svg`);
const staticPath = join(outputDir, `${login}-static.svg`);
writeFileSync(livePath, card.svg);

const staticSvg = card.svg.replace(/<animate(?:Transform)?\b[^>]*\/>/g, "");
writeFileSync(staticPath, staticSvg);

console.log(`login: ${login}`);
console.log(`upstream calls: ${calls.length}`);
console.log(`live: ${livePath} (${Buffer.byteLength(card.svg)} bytes)`);
console.log(`static: ${staticPath} (${Buffer.byteLength(staticSvg)} bytes)`);
