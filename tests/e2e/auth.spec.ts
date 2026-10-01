import { expect, test } from "@playwright/test";

const userPrincipal = process.env.CI_USER_PRINCIPAL;
const adminPrincipal = process.env.CI_ADMIN_PRINCIPAL;

function required(value: string | undefined, name: string) {
  if (!value) throw new Error(`MISSING_${name}`);
  return value;
}

test("anonymous requests are rejected by the identity endpoint", async ({ request }) => {
  const response = await request.get("/api/me");
  expect(response.status()).toBe(401);
  await expect(response.json()).resolves.toEqual({ error: "AUTHENTICATION_REQUIRED" });
});

test("SQL-derived authenticated role can access account identity", async ({ request }) => {
  const response = await request.get("/api/me", {
    headers: { "x-ci-client-principal": required(userPrincipal, "CI_USER_PRINCIPAL") },
  });
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body.email).toBe("ci-user@reward-router.invalid");
  expect(body.roles).toEqual(["authenticated"]);
});

test("SQL-derived admin role reaches the protected administration surface", async ({ page }) => {
  await page.setExtraHTTPHeaders({ "x-ci-client-principal": required(adminPrincipal, "CI_ADMIN_PRINCIPAL") });
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Operations" })).toBeVisible();
  await expect(page.getByText("Signed in as ci-user@reward-router.invalid")).toBeVisible();
});

test("authenticated user without admin role receives forbidden", async ({ page }) => {
  await page.setExtraHTTPHeaders({ "x-ci-client-principal": required(userPrincipal, "CI_USER_PRINCIPAL") });
  const response = await page.goto("/admin");
  expect(response?.status()).toBe(403);
  await expect(page.getByRole("heading", { name: "Operations" })).toHaveCount(0);
});


test("authenticated account pages use durable SQL state without business fixtures", async ({ page }) => {
  await page.setExtraHTTPHeaders({ "x-ci-client-principal": required(userPrincipal, "CI_USER_PRINCIPAL") });

  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByText("₹0.00")).toHaveCount(3);

  await page.goto("/orders");
  await expect(page.getByText("No affiliate conversion has been attributed to your account yet.")).toBeVisible();

  await page.goto("/redeem");
  await expect(page.getByText("No issuer-backed gift-card inventory is currently available.")).toBeVisible();
});

test("admin store API enforces roles without creating merchant fixtures", async ({ request }) => {
  const userResponse = await request.get("/api/admin/stores", {
    headers: { "x-ci-client-principal": required(userPrincipal, "CI_USER_PRINCIPAL") },
  });
  expect(userResponse.status()).toBe(403);

  const adminResponse = await request.get("/api/admin/stores", {
    headers: { "x-ci-client-principal": required(adminPrincipal, "CI_ADMIN_PRINCIPAL") },
  });
  expect(adminResponse.status()).toBe(200);
  await expect(adminResponse.json()).resolves.toEqual({ stores: [] });
});
