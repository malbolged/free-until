import { defineConfig, devices } from "@playwright/test";

/** Clicks through the real page in real Chrome, with a stand-in for the server. */
export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  // A race needs a few seconds to run.
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: process.env.CI ? 4 : 6,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: {
    baseURL: "http://localhost:5199",
    channel: "chrome",
    contextOptions: { reducedMotion: "reduce" },
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "computer", use: { ...devices["Desktop Chrome"], channel: "chrome" } },
    { name: "phone", use: { ...devices["Pixel 7"], channel: "chrome" } },
  ],
  webServer: {
    command: "npx vite --config e2e/vite.config.ts",
    url: "http://localhost:5199",
    reuseExistingServer: false,
  },
});
