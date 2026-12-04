import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
const port = new URL(baseURL).port || "3000";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  expect: {
    timeout: 15000,
  },
  reporter: "list",
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "npx tsx server/_core/index.ts",
    url: `${baseURL}/health`,
    env: {
      NODE_ENV: "development",
      PORT: port,
      SKIP_VITE_MIDDLEWARE: "0",
      ALLOW_INSECURE_NOAUTH: "1",
    },
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
});
