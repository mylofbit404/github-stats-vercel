const USERNAME_PATTERN =
  /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;

export type ValidationReason = "missing" | "invalid";

export type UserValidation =
  | { ok: true; user: string }
  | { ok: false; reason: ValidationReason };

export function validateUsername(value: unknown): UserValidation {
  if (typeof value !== "string" || value.length === 0) {
    return { ok: false, reason: "missing" };
  }
  if (!USERNAME_PATTERN.test(value)) {
    return { ok: false, reason: "invalid" };
  }
  return { ok: true, user: value };
}

export function parseUserQuery(query: unknown): UserValidation {
  if (!query || typeof query !== "object") {
    return { ok: false, reason: "missing" };
  }

  const raw = (query as Record<string, unknown>).user;
  if (raw === undefined) {
    return { ok: false, reason: "missing" };
  }
  if (Array.isArray(raw)) {
    if (raw.length !== 1) {
      return { ok: false, reason: "invalid" };
    }
    return validateUsername(raw[0]);
  }
  return validateUsername(raw);
}
