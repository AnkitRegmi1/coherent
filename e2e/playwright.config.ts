import { defineConfig } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PORT = 3099;
// A second server, set up the way it runs online.
const ONLINE_PORT = 3098;

const freshFolder = () => mkdtempSync(join(tmpdir(), "coherent-e2e-"));

export default defineConfig({
  projects: [
    { name: "app", testMatch: "*.e2e.ts", testIgnore: "ai.e2e.ts" },
    { name: "ai", testMatch: "ai.e2e.ts", dependencies: ["app"] },
  ],
  timeout: 20_000,
  expect: { timeout: 5_000 },
  fullyParallel: true,
  workers: 3,
  forbidOnly: !!process.env["CI"],
  retries: process.env["CI"] ? 1 : 0,
  use: {
    baseURL: `http://localhost:${PORT}`,
    // Set PW_CHANNEL=msedge or chrome to use a browser you already have.
    ...(process.env["PW_CHANNEL"] && { channel: process.env["PW_CHANNEL"] }),
    trace: "retain-on-failure",
  },
  // Tests the built app, served the way it runs in Docker.
  // A fresh database each time, so tests never touch real documents.
  webServer: [
    {
      command: "corepack pnpm --dir ../web build && node src/main.ts",
      cwd: "../apps/server",
      port: PORT,
      env: { PORT: String(PORT), DATA_DIR: freshFolder() },
    },
    {
      command: "node src/main.ts",
      cwd: "../apps/server",
      port: ONLINE_PORT,
      env: { PORT: String(ONLINE_PORT), DATA_DIR: freshFolder(), OWNER_PASSWORD: "correct horse battery" },
    },
  ],
});
