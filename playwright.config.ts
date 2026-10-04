import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.REWARD_ROUTER_BASE_URL;
if (!baseURL) throw new Error("MISSING_REWARD_ROUTER_BASE_URL");

export default defineConfig({
  testDir: "./tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: 0,
  reporter: "line",
  projects: [
    {
      name: "desktop",
      use: {
        baseURL,
        trace: "retain-on-failure",
        screenshot: "only-on-failure",
        ...devices["Desktop Chrome"],
      },
    },
    {
      name: "mobile",
      use: {
        baseURL,
        trace: "retain-on-failure",
        screenshot: "only-on-failure",
        ...devices["Pixel 7"],
      },
    },
  ],
});
