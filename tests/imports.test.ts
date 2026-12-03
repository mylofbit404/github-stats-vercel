import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const RELATIVE_IMPORT = /from\s+["'](\.[^"']+)["']/g;
const VALID_EXTENSION = /\.(js|json|mjs|cjs|css)$/;

function sourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...sourceFiles(path));
    } else if (entry.name.endsWith(".ts")) {
      files.push(path);
    }
  }
  return files;
}

describe("production ESM imports", () => {
  it("uses explicit file extensions in api and lib", () => {
    const offenders: string[] = [];
    for (const dir of ["api", "lib"]) {
      for (const file of sourceFiles(join(ROOT, dir))) {
        const source = readFileSync(file, "utf8");
        for (const match of source.matchAll(RELATIVE_IMPORT)) {
          if (!VALID_EXTENSION.test(match[1])) {
            offenders.push(
              `${file.replace(`${ROOT}/`, "")}: ${match[1]}`,
            );
          }
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});
