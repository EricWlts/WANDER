import { defineConfig, devices } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import nodePath from "node:path";

/**
 * Editor run against its own test instance: own data folder (WANDER_INSTANCE), own ports,
 * test password. Never against .instance/. Start: npm run e2e:editor
 */
const instance = process.env.WANDER_E2E_INSTANCE || mkdtempSync(nodePath.join(tmpdir(), "wander-e2e-"));
export const E2E_PASSWORD = "e2e-testpasswort-wander";

export default defineConfig({
  testDir: ".",
  testMatch: "editor.spec.ts",
  timeout: 180_000,
  expect: { timeout: 15_000 },
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:5174",
    reducedMotion: "reduce",
    viewport: { width: 1440, height: 900 },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
  webServer: [
    {
      command: ".venv/bin/python -m backend.app",
      cwd: "..",
      port: 5002,
      reuseExistingServer: false,
      env: {
        PORT: "5002",
        WANDER_INSTANCE: instance,
        WANDER_ADMIN_PASSWORD: E2E_PASSWORD,
        WANDER_SECRET_KEY: "wander-e2e-only",
      },
    },
    {
      command: "npx vite --host 127.0.0.1 --port 5174 --strictPort",
      cwd: "..",
      port: 5174,
      reuseExistingServer: false,
      env: { WANDER_BACKEND_URL: "http://127.0.0.1:5002" },
    },
  ],
});
