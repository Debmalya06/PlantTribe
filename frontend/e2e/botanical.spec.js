import { test, expect } from "@playwright/test";

test("workspace keyboard navigation and consent-free local scan preview", async ({
  page,
}) => {
  const me = {
    role: "GARDENER",
    username: "tester",
    token: "fixture",
    timezone: "Asia/Kolkata",
  };
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("requestfailed", (request) => {
    if (request.failure()?.errorText !== "net::ERR_ABORTED")
      errors.push(request.url());
  });
  await page.addInitScript(
    (u) => sessionStorage.setItem("garden", JSON.stringify(u)),
    me,
  );
  let finish;
  const ready = new Promise((resolve) => {
    finish = resolve;
  });
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/diagnose-plant") {
      await ready;
      return route.fulfill({ json: { details: "Fixture photo checked" } });
    }
    return route.fulfill({
      json:
        {
          "/api/me": me,
          "/api/features": {},
          "/api/doctor/status": { available: true, speciesReady: true },
        }[path] || [],
    });
  });
  await page.goto("/doctor");
  await expect(page.locator(".photo-sources")).toBeVisible();
  for (const width of [1920, 1440, 1280, 1024, 768, 430, 390, 360]) {
    await page.setViewportSize({ width, height: 850 });
    for (const mode of ["light", "dark"]) {
      await page
        .locator("html")
        .evaluate((el, m) => (el.dataset.theme = m), mode);
      if (mode === "light" && [1440, 390].includes(width)) {
        await page.evaluate(() =>
          Promise.all(
            [...document.querySelectorAll(".health-room img")].map((img) =>
              img.decode(),
            ),
          ),
        );
        await page
          .locator(".health-room")
          .screenshot({
            path: "../docs/design/doctor-" + width + ".jpg",
            quality: 88,
          });
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        mode + width,
      ).toBeLessThanOrEqual(width);
    }
  }
  await expect(page.getByText("Example", { exact: true })).toBeVisible();
  const more = page.getByRole("button", { name: "More", exact: true });
  await more.click();
  await expect(page.locator("#site-menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#site-menu")).toBeHidden();
  await more.click();
  await page.locator("header .logo").first().dispatchEvent("pointerdown");
  await expect(page.locator("#site-menu")).toBeHidden();
  await page
    .locator(".photo-sources input")
    .first()
    .setInputFiles("public/7.jpg");
  await expect(page.locator("#preview")).toBeVisible();
  await expect(page.getByText("Example", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Analyse plant" }).click();
  await expect(page.locator(".scan-preview")).toHaveAttribute(
    "aria-busy",
    "true",
  );
  await page.locator(".scan-preview").scrollIntoViewIfNeeded();
  await page.screenshot({ path: "../docs/design/after-scan-360.jpg" });
  finish();
  await expect(page.getByText("Fixture photo checked")).toBeVisible();
  await page.getByText("Remove photo").click();
  await expect(page.locator("#preview")).toHaveCount(0);
  expect(errors).toEqual([]);
});
