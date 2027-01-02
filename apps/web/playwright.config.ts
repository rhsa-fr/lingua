import { defineConfig } from "@playwright/test";

/**
 * Browser QA against a running Lingua stack (API on :8080, web on :8081).
 * Set PLAYWRIGHT_CHROMIUM_EXECUTABLE to reuse an already installed Chromium
 * when the pinned Playwright browser revision is not downloaded yet.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://127.0.0.1:8081",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
    },
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
