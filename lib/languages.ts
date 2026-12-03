import { MAX_LANGUAGES } from "./config.js";

export interface LanguageShare {
  name: string;
  bytes: number;
  percent: number;
}

export function languageTotal(languages: Record<string, number>): number {
  let total = 0;
  for (const [name, bytes] of Object.entries(languages)) {
    if (isReservedKey(name)) {
      continue;
    }
    if (Number.isFinite(bytes) && bytes > 0) {
      total += bytes;
    }
  }
  return total;
}

function isReservedKey(name: string): boolean {
  return name === "__proto__" || name === "constructor" || name === "prototype";
}

export function topLanguages(
  languages: Record<string, number>,
  limit = MAX_LANGUAGES,
): LanguageShare[] {
  const total = languageTotal(languages);
  if (total <= 0) {
    return [];
  }

  return Object.entries(languages)
    .filter(([name]) => !isReservedKey(name))
    .filter(([, bytes]) => Number.isFinite(bytes) && bytes > 0)
    .sort((left, right) => right[1] - left[1])
    .slice(0, limit)
    .map(([name, bytes]) => ({
      name,
      bytes,
      percent: (bytes / total) * 100,
    }));
}
