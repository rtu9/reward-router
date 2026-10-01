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
      DATABASE_URL: process.env.DATABASE_URL ?? "",
      CI_AUTH_TESTING: process.env.CI === "true" ? "true" : "false",
    },
  },
});
