import { test, expect } from "@playwright/test";
test("public layout", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  for (const width of [1440, 360, 390, 768, 1024, 1920]) {
    await page.setViewportSize({ width, height: 970 });
    await expect(page.locator("h1")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if (width === 1440 || width === 360)
      await page.screenshot({ path: "../.tools/home" + width + ".png" });
  }
  expect(errors).toEqual([]);
});
test("garden and grower marketplace", async ({ browser }) => {
  test.skip(process.env.FARMER_ENABLED !== "true", "Requires Farmer features");
  const stamp = Date.now();
  async function join(role) {
    let p = await browser.newPage();
    p.on("response", (r) => {
      if (r.status() >= 400) console.log(r.status(), r.url());
    });
    p.on("pageerror", (e) => console.log(e.message));
    await p.goto("/register");
    await p.locator("select").selectOption(role);
    const username = role + stamp;
    for (let [k, v] of Object.entries({
      firstName: "Green",
      lastName: "Leaf",
      username,
      email: username + "@example.org",
      password: "test-garden-only",
    }))
      await p.locator("[name=" + k + "]").fill(v);
    await p.locator("form > button").click();
    await expect(p.locator("h1")).toContainText("Welcome", { timeout: 15000 });
    return p;
  }
  const p = await join("GARDENER");
  await p.getByText("Add your first plant").click();
  await p.locator("[name=name]").fill("Rose");
  await p.locator("[name=plantingDate]").fill("2026-01-01");
  await p.locator("[name=wateringFrequency]").fill("3");
  await p.locator("form > button").click();
  await p.getByText("Mark as watered").click();
  await expect(
    p.getByRole("heading", { name: "Water", exact: true }),
  ).toBeVisible();
  await p.getByText("Edit plant").click();
  await p.locator("[name=name]").fill("Rose bush");
  await p.locator("form > button").click();
  await expect(p.locator("h1")).toHaveText("Rose bush");
  await p.getByText("Diagnose", { exact: true }).click();
  await p.getByLabel("Symptoms", {exact:true}).fill("yellow leaves");
  await p.locator("form > button").click();
  await expect(p.locator(".doctor-result").getByText(/Moisture stress/)).toBeVisible();
  await p.locator(".health-history summary").first().click();
  await expect(p.locator(".health-history").getByText(/Moisture stress/)).toBeVisible();
  await p.goBack();
  p.once("dialog", (d) => d.accept());
  await p.getByText("Delete", { exact: true }).click();
  await expect(p.locator("h1")).toHaveText("My garden");
  const farmer = await join("FARMER");
  await farmer.goto("/inventory");
  await farmer.getByText("Add product").click();
  let name = "Basil " + stamp;
  for (const [k, v] of Object.entries({
    name,
    description: "Basil in a pot",
    unit: "pot",
    price: "90",
    quantity: "4",
  }))
    await farmer.locator("[name=" + k + "]").fill(v);
  await farmer.locator("form > button").click();
  await expect(farmer.getByText("Edit", { exact: true })).toBeVisible();
  await p.goto("/market");
  await p.getByText(name).click();
  await p.getByText("Save to wishlist").click();
  await expect(p.getByText("Remove from wishlist")).toBeVisible();
  await p.goto("/wishlist");
  await p.getByText(name).click();
  await expect(p.getByText("Add to cart")).toBeEnabled();
  await p.route(
    "**/api/marketplace/cart",
    (route) =>
      route.fulfill({ status: 400, json: { message: "Not enough stock" } }),
    { times: 1 },
  );
  await p.getByText("Add to cart").click();
  await expect(p.getByRole("alert")).toHaveText("Not enough stock");
  await expect(p).toHaveURL(/\/product\/\d+$/);
  await p.getByText("Add to cart").click();
  await expect(p.getByRole("alert")).toHaveText("Added to cart");
  await expect(p).toHaveURL(/\/product\/\d+$/);
  const goToCart = p.getByRole("link", { name: "Go to cart" });
  await expect(goToCart).toBeVisible();
  await p.reload();
  await goToCart.click();
  await expect(p).toHaveURL(/\/cart$/);
  await expect(p.getByRole("heading", { name: "Shopping cart" })).toBeVisible();
  await expect(p.getByText(/Subtotal/)).toContainText("90");
  await p.getByLabel("Details").fill("Example delivery address");
  await p.getByText("Add address").click();
  await expect(p.getByText("Remove", { exact: true })).toHaveCount(2);
  await p.locator(".profile summary").click();
  await p.getByText("Sign out").click();
  await p.waitForURL("**/");
  await p.goto("/login");
  await p.locator("[name=username]").fill("GARDENER" + stamp);
  await p.locator("[name=password]").fill("test-garden-only");
  await p.locator("form > button").click();
  await expect(p.locator("h1")).toContainText("Welcome");
  await p.goto("/cart");
  await expect(p.getByText(/Subtotal/)).toContainText("90");
  await farmer.close();
  await p.close();
});
