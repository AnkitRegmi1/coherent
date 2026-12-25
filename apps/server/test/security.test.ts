import { expect, test } from "vitest";
import { isTrusted } from "../src/security.ts";

test.each([
  [{ host: "localhost:5180", origin: "http://localhost:5180" }, true],
  [{ host: "127.0.0.1:3001" }, true],
  [{ host: "localhost:3001", origin: "https://evil.example" }, false],
  [{ host: "localhost:3001", origin: "http://localhost:9999" }, false],
  [{ host: "evil.example", origin: "http://evil.example" }, false],
])("%j is trusted: %s", (headers, trusted) => {
  expect(isTrusted({ headers })).toBe(trusted);
});
