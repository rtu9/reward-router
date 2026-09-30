import { expect, test } from "@playwright/test";

test("public homepage is usable and does not horizontally overflow", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("affiliate commission");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
});
test("stores exposes explicit empty state instead of runtime fixtures", async ({ page }) => {
  await page.goto("/stores");
  await expect(page.getByText(/No production merchants are configured yet/i)).toBeVisible();
});
test("liveness and readiness are distinct and deterministic", async ({ request }) => {
  const live = await request.get("/api/health");
  expect(live.ok()).toBe(true);
  await expect(live.json()).resolves.toMatchObject({ ok: true, service: "reward-router" });
  const ready = await request.get("/api/ready");
  expect(ready.ok()).toBe(true);
  await expect(ready.json()).resolves.toMatchObject({ ok: true, service: "reward-router", databaseMode: "memory" });
});
