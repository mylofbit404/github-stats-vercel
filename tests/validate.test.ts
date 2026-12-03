import { describe, expect, it } from "vitest";
import { parseUserQuery, validateUsername } from "../lib/validate.js";

describe("validateUsername", () => {
  it("accepts a normal login", () => {
    expect(validateUsername("mylofbit404")).toEqual({ ok: true, user: "mylofbit404" });
  });

  it("accepts uppercase letters", () => {
    expect(validateUsername("NashZhee404")).toEqual({
      ok: true,
      user: "NashZhee404",
    });
  });

  it("accepts a single hyphen between characters", () => {
    expect(validateUsername("foo-bar")).toEqual({ ok: true, user: "foo-bar" });
  });

  it("accepts a 39 character login", () => {
    const login = "a".repeat(39);
    expect(validateUsername(login)).toEqual({ ok: true, user: login });
  });

  it("rejects a 40 character login", () => {
    expect(validateUsername("a".repeat(40))).toEqual({
      ok: false,
      reason: "invalid",
    });
  });

  it.each([
    ["leading hyphen", "-mylofbit404"],
    ["trailing hyphen", "mylofbit404-"],
    ["double hyphen", "octo--cat"],
    ["space", "not a user"],
    ["punctuation", "mylofbit404!"],
    ["unicode", "üser"],
    ["path traversal", "../etc/passwd"],
    ["markup", "<script>"],
  ])("rejects %s", (_label, value) => {
    expect(validateUsername(value)).toEqual({ ok: false, reason: "invalid" });
  });

  it("treats an empty string as missing", () => {
    expect(validateUsername("")).toEqual({ ok: false, reason: "missing" });
  });

  it("treats a non-string as missing", () => {
    expect(validateUsername(undefined)).toEqual({
      ok: false,
      reason: "missing",
    });
  });
});

describe("parseUserQuery", () => {
  it("reads a string query value", () => {
    expect(parseUserQuery({ user: "mylofbit404" })).toEqual({
      ok: true,
      user: "mylofbit404",
    });
  });

  it("reads a single entry array", () => {
    expect(parseUserQuery({ user: ["mylofbit404"] })).toEqual({
      ok: true,
      user: "mylofbit404",
    });
  });

  it("rejects repeated query values", () => {
    expect(parseUserQuery({ user: ["mylofbit404", "nashzhee404"] })).toEqual({
      ok: false,
      reason: "invalid",
    });
  });

  it("reports a missing query", () => {
    expect(parseUserQuery({})).toEqual({ ok: false, reason: "missing" });
    expect(parseUserQuery(undefined)).toEqual({
      ok: false,
      reason: "missing",
    });
  });
});
