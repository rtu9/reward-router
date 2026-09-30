import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: 0,
  reporter: "line",
  projects: [
    {
      name: "desktop",
      use: {
        baseURL: "http://127.0.0.1:3108",
        trace: "retain-on-failure",
        screenshot: "only-on-failure",
        ...devices["Desktop Chrome"],
      },
    },
    {
      name: "mobile",
      use: {
        baseURL: "http://127.0.0.1:3108",
        trace: "retain-on-failure",
        screenshot: "only-on-failure",
        ...devices["Pixel 7"],
      },
    },
  ],
  webServer: {
    command: "npm run dev -- --port 3108",
    url: "http://127.0.0.1:3108/api/health",
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      DATABASE_MODE: "memory",
      ENABLE_DEV_AUTH: "true",
      NEXTAUTH_SECRET: "e2e-only-secret-e2e-only-secret-123456",
      GIFT_CARD_ENCRYPTION_KEY: "MDEyMzQ1Njc4OTAxMjM0NTY3ODkwMTIzNDU2Nzg5MDE=",
    },
  },
});
