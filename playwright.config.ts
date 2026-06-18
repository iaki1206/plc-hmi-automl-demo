import { defineConfig, devices } from "@playwright/test";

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
    baseURL: "http://localhost:3000",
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
    url: "http://localhost:3000/health",
    env: {
      NODE_ENV: "development",
      SKIP_VITE_MIDDLEWARE: "0",
      ALLOW_INSECURE_NOAUTH: "1",
    },
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
});
