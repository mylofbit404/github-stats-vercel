import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const login = process.argv[2] ?? "nashzhee404";
const artifacts = join(root, "artifacts");
const chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const targets = [
  {
    source: join(artifacts, `${login}-static.svg`),
    output: join(artifacts, `${login}-card.png`),
  },
  {
    source: join(root, "..", "github-stats.svg"),
    output: join(artifacts, "reference-card.png"),
  },
];

if (!existsSync(chrome)) {
  throw new Error(`Chrome not found at ${chrome}`);
}

mkdirSync(artifacts, { recursive: true });

for (const target of targets) {
  if (!existsSync(target.source)) {
    throw new Error(`Missing source SVG: ${target.source}`);
  }

  const frozen = join(
    artifacts,
    `${basename(target.source, ".svg")}-frozen.svg`,
  );
  const markup = readFileSync(target.source, "utf8").replace(
    /<animate(?:Transform)?\b[^>]*\/>/g,
    "",
  );
  writeFileSync(frozen, markup);

  execFileSync(
    chrome,
    [
      "--headless=new",
      "--disable-gpu",
      "--hide-scrollbars",
      "--force-device-scale-factor=1",
      "--window-size=840,384",
      "--default-background-color=00000000",
      `--screenshot=${target.output}`,
      pathToFileURL(frozen).href,
    ],
    { stdio: "ignore" },
  );
  console.log(`wrote ${target.output}`);
}
