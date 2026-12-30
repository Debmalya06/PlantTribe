import { test, expect } from "@playwright/test";
test("Plant Doctor product tour", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/api/**", (r) =>
    r.fulfill({ json: r.request().url().includes("features") ? {} : [] }),
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const phone = page.locator(".pd-device");
  const bounds = () =>
    phone.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return [r.x + scrollX, r.y + scrollY, r.width, r.height].map(Math.round);
    });
  const initial = await bounds();
  await page.getByRole("button", { name: "Pause plant demo" }).click();
  await page.waitForTimeout(3100);
  await expect(phone).toContainText("Start scan");
  await page.getByRole("button", { name: "Play plant demo" }).click();
  for (const [name, selector] of [
    ["camera", ".pd-camera"],
    ["scan", ".pd-scan"],
    ["result", ".pd-sheet strong"],
    ["care", ".pd-scroll"],
    ["journal", ".pd-journal"],
    ["assistant", ".pd-chat p:nth-child(4)"],
    ["intro", ".pd-intro"],
  ]) {
    await page.locator(selector).waitFor({ timeout: 9000 });
    await page.waitForTimeout(name === "care" ? 1500 : 750);
    expect(await bounds()).toEqual(initial);
    if (name === "scan" || name === "result")
      await page.screenshot({
        path: "../docs/design/hero-" + name + ".jpg",
        quality: 90,
      });
    else
      await phone.screenshot({ path: "../docs/design/demo-" + name + ".jpg" });
  }
  expect(errors).toEqual([]);
});
test("responsive static hero with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/**", (r) =>
    r.fulfill({ json: r.request().url().includes("features") ? {} : [] }),
  );
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Play plant demo" }),
  ).toBeVisible();
  for (const width of [320, 360, 390, 768, 820, 1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 920 });
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if (width === 390 || width === 1024)
      await page.screenshot({ path: "../docs/design/hero-" + width + ".jpg" });
  }
  await page.getByLabel("Switch to dark mode").click();
  await page.screenshot({ path: "../docs/design/hero-dark.jpg" });
  await expect(page.locator(".pd-intro")).toBeVisible();
});
