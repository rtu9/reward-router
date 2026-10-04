import { expect, test } from "@playwright/test";

const userState = "test-results/auth-user.json";
const adminState = "test-results/auth-admin.json";

test.describe("anonymous access", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("anonymous requests are redirected to the application sign-in page", async ({ page }) => {
    const response = await page.goto("/dashboard");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Sign in to RewardRouter" })).toBeVisible();
  });

  test("anonymous API requests are rejected by the identity endpoint", async ({ context }) => {
    const response = await context.request.get("/api/me", { maxRedirects: 0 });
    expect(response.status()).toBe(302);
    expect(response.headers().location).toContain("/sign-in");
  });
});

test.describe("authenticated user", () => {
  test.use({ storageState: userState });

  test("can access account identity and durable account pages", async ({ context, page }) => {
    const identity = await context.request.get("/api/me");
    expect(identity.status()).toBe(200);
    await expect(identity.json()).resolves.toMatchObject({ roles: ["authenticated"] });

    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    await expect(page.getByText("₹0.00")).toHaveCount(3);

    await page.goto("/orders");
    await expect(page.getByText("No affiliate conversion has been attributed to your account yet.")).toBeVisible();

    await page.goto("/redeem");
    await expect(page.getByText("No issuer-backed gift-card inventory is currently available.")).toBeVisible();
  });

  test("cannot access administrative pages or APIs", async ({ context, page }) => {
    const apiResponse = await context.request.get("/api/admin/stores");
    expect(apiResponse.status()).toBe(403);

    const pageResponse = await page.goto("/admin");
    expect(pageResponse?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Operations" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "You do not have permission to open this page." })).toBeVisible();
  });
});

test.describe("database-backed admin", () => {
  test.use({ storageState: adminState });

  test("reaches administrative pages and APIs through the application role table", async ({ context, page }) => {
    const identity = await context.request.get("/api/me");
    expect(identity.status()).toBe(200);
    await expect(identity.json()).resolves.toMatchObject({ roles: ["authenticated", "admin"] });

    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Operations", exact: true })).toBeVisible();
    await expect(page.getByText(/Signed in as e2e-admin-/)).toBeVisible();

    const stores = await context.request.get("/api/admin/stores");
    expect(stores.status()).toBe(200);
    await expect(stores.json()).resolves.toEqual({ stores: [] });
  });
});
