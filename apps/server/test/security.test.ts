import { afterEach, expect, test, vi } from "vitest";
import { createOwner, isLocal, SESSION_COOKIE, SESSION_LENGTH } from "../src/security.ts";

const PASSWORD = "correct horse battery";

afterEach(() => vi.useRealTimers());

test.each([
  [{ host: "localhost:5180", origin: "http://localhost:5180" }, true],
  [{ host: "127.0.0.1:3001" }, true],
  [{ host: "localhost:3001", origin: "https://evil.example" }, false],
  [{ host: "localhost:3001", origin: "http://localhost:9999" }, false],
  [{ host: "evil.example", origin: "http://evil.example" }, false],
  [{ host: "localhost:3001", "x-forwarded-for": "203.0.113.5" }, false],
])("%j is local: %s", (headers, local) => {
  expect(isLocal({ headers })).toBe(local);
});

test("without a password, only this computer is the owner", () => {
  const owner = createOwner(undefined);
  expect(owner.isOwner({ headers: { host: "localhost:3001" } })).toBe(true);
  expect(owner.mayAsk({ headers: { host: "app.example" } })).toBe(false);
});

test("with a password, being on this computer is not enough", () => {
  const owner = createOwner(PASSWORD);
  const site = { host: "app.example", origin: "https://app.example" };
  expect(owner.isOwner({ headers: { host: "localhost:3001" } })).toBe(false);
  expect(owner.mayAsk({ headers: site })).toBe(true);
  expect(owner.mayAsk({ headers: { ...site, origin: "https://evil.example" } })).toBe(false);

  const result = owner.signIn(PASSWORD);
  if ("error" in result) throw new Error(result.error);
  const request = { headers: { ...site, cookie: `other=1; ${SESSION_COOKIE}=${result.session}` } };
  expect(owner.isOwner(request)).toBe(true);
  owner.signOut(request);
  expect(owner.isOwner(request)).toBe(false);
});

test("a session ends by itself", () => {
  vi.useFakeTimers();
  const owner = createOwner(PASSWORD);
  const result = owner.signIn(PASSWORD);
  if ("error" in result) throw new Error(result.error);
  const request = { headers: { cookie: `${SESSION_COOKIE}=${result.session}` } };
  vi.advanceTimersByTime(SESSION_LENGTH - 1);
  expect(owner.isOwner(request)).toBe(true);
  vi.advanceTimersByTime(1);
  expect(owner.isOwner(request)).toBe(false);
});

test("guessing the password is slowed down", () => {
  vi.useFakeTimers();
  const owner = createOwner(PASSWORD);
  for (let index = 0; index < 10; index += 1) {
    expect(owner.signIn("a guess")).toEqual({ error: "WRONG_PASSWORD" });
  }
  expect(owner.signIn(PASSWORD)).toEqual({ error: "TOO_MANY_TRIES" });
  vi.advanceTimersByTime(60_000);
  expect(owner.signIn(PASSWORD)).toHaveProperty("session");
});

test("a short password is refused", () => {
  expect(() => createOwner("short")).toThrow("at least 12");
});
