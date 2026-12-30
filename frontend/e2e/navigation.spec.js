import { test, expect } from "@playwright/test";
test("sticky header, theme, library photos and admin entry", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Switch to dark mode").click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.evaluate(() => window.scrollTo(0, 1200));
  await expect
    .poll(() =>
      page.locator("header").evaluate((el) => el.getBoundingClientRect().top),
    )
    .toBe(0);
  await expect(page.locator("h1")).toHaveCSS("cursor", "default");
  await page.goto("/explore");
  await expect(page.locator(".library img")).toHaveCount(50);
  await page.locator(".library img").evaluateAll((imgs) =>
    Promise.all(
      imgs.map((i) => {
        i.loading = "eager";
        return i.decode();
      }),
    ),
  );
  await page.getByRole("button", { name: "Fruits" }).click();
  await expect(page.locator(".library img")).toHaveCount(7);
  await page.getByLabel("Search plant library").fill("mango");
  await expect(page.locator(".library .guide-tile strong")).toHaveText("Mango");
  await page.goto("/doctor");
  await expect(page.getByText(/A plant health tool/)).toBeVisible();
  await page.goto("/about");
  await expect(page.getByText("Administrators")).toBeVisible();
  await page.goto("/register");
  await page.goto("/admin");
  await expect(page).toHaveURL(/admin\/login$/);
  await expect(
    page.getByRole("heading", { name: "Admin sign in" }),
  ).toBeVisible();
  await expect(page.locator("[name=email]")).toHaveCount(0);
  await page.getByLabel("Switch to light mode").click();
});
test("schedule, persist, snooze and finish a calendar task", async ({
  page,
}) => {
  const username = "cal" + Date.now();
  await page.goto("/register");
  for (const [k, v] of Object.entries({
    username,
    firstName: "Green",
    lastName: "Garden",
    email: username + "@example.org",
    password: "test-garden-only",
  }))
    await page.locator("[name=" + k + "]").fill(v);
  await page.locator("form > button").click();
  await page.getByText("Add your first plant").click();
  await page.locator("[name=name]").fill("Mint");
  await page.locator("[name=plantingDate]").fill("2026-01-01");
  await page.locator("form > button").click();
  await expect(page.locator("h1")).toHaveText("Mint");
  await page.goto("/calendar");
  await page.getByText("+ Add reminder").click();
  await page.getByLabel("Care task").selectOption("Repot");
  await page.getByText("Save reminder").click();
  await expect(page.locator(".todo")).toContainText("Repot");
  await page.reload();
  await page.getByText("Snooze 1 day").click();
  await expect(page.getByRole("alert")).toContainText("Rescheduled");
  for (const width of [1440, 1152, 768, 360]) {
    await page.setViewportSize({ width, height: 960 });
    await expect(page.locator(".todo")).toContainText("Repot");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if (width === 360) {
      await page.getByLabel("Switch to dark mode").click();
      await expect(page.getByRole("alert")).toHaveCount(0, { timeout: 7500 });
      await page.screenshot({ path: "../.tools/calendar.png" });
    }
  }
  await page.getByLabel("Complete Repot for Mint").click();
  await expect(page.locator(".todo")).toHaveCount(0);
});
