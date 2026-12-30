import { test, expect } from "@playwright/test";

async function setup(page, role, farmerEnabled = false) {
  await page.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    const user = {
      username: "member",
      firstName: "Green",
      role,
      token: "fixture",
    };
    const responses = {
      "/api/features": { farmerEnabled },
      "/api/auth/register": user,
      "/api/auth/login": user,
      "/api/me": user,
      "/api/admin": {
        users: [],
        products: [],
        orders: [],
        reports: [],
        logs: [],
      },
    };
    return route.fulfill({ json: responses[path] ?? [] });
  });
}

async function login(page, path) {
  await page.goto(path);
  await page.locator("[name=username]").fill("member");
  await page.locator("[name=password]").fill("test-garden-only");
  await page.locator("form > button").click();
}

test("signup omits role and opens the Gardener overview", async ({ page }) => {
  await setup(page, "GARDENER");
  await page.goto("/register");
  await expect(page.locator("select")).toHaveCount(0);
  for (const [key, value] of Object.entries({
    firstName: "Green",
    lastName: "Leaf",
    username: "member",
    email: "member@example.org",
    password: "test-garden-only",
  }))
    await page.locator("[name=" + key + "]").fill(value);
  const request = page.waitForRequest("**/api/auth/register");
  await page.locator("form > button").click();
  expect((await request).postDataJSON()).not.toHaveProperty("role");
  await expect(page).toHaveURL(/overview$/);
  await expect(page.locator("aside")).toContainText("Cart");
  await expect(page.getByText(/^Sales/)).toHaveCount(0);
  await page.goto("/admin");
  await expect(page.locator("h1")).toHaveText("Access denied");
  await page.getByText("Back to my dashboard").click();
  await expect(page).toHaveURL(/overview$/);
});

for (const enabled of [false, true]) {
  test("existing Farmer with feature " + enabled, async ({ page }) => {
    await setup(page, "FARMER", enabled);
    await page.goto("/register");
    await expect(page.locator("select")).toHaveCount(enabled ? 1 : 0);
    await login(page, "/login");
    await expect(page.locator("h1")).toContainText("Welcome");
    await expect(page.locator("aside")).toContainText("My garden");
    await expect(page.getByText(/^Sales/)).toHaveCount(enabled ? 1 : 0);
    await expect(page.locator("aside a[href='/inventory']")).toHaveCount(
      enabled ? 1 : 0,
    );
    for (const path of ["/inventory", "/sales", "/farmer-dashboard"]) {
      await page.goto(path);
      await expect(page).toHaveURL(
        new RegExp(
          (enabled && path !== "/farmer-dashboard" ? path : "/overview") + "$",
        ),
      );
      await expect(page.locator("main")).not.toBeEmpty();
      if (!enabled) await expect(page.getByText(/^Sales/)).toHaveCount(0);
    }
  });
}

for (const role of ["ADMIN", "GARDENER"]) {
  test("dedicated Admin entry for " + role, async ({ page }) => {
    await setup(page, role);
    await login(page, "/admin");
    await expect(page).toHaveURL(/admin$/);
    await expect(page.locator("h1")).toHaveText(
      role === "ADMIN" ? "Administration" : "Access denied",
    );
  });
}
