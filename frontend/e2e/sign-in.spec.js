import {test, expect} from "@playwright/test";

test("sign-in fits without scrolling", async ({page}) => {
  await page.route("**/api/**", route => route.fulfill({json:{}}));
  for (const path of ["/login", "/admin/login"]) {
    await page.goto(path);
    await expect(page.locator(".sign-in form")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    for (const [width,height] of [[1366,768],[1280,640],[390,844],[360,720],[320,568]]) {
      await page.setViewportSize({width,height});
      await expect(page.locator(".sign-in form > button")).toBeInViewport({ratio:1});
      expect(await page.evaluate(() => document.documentElement.scrollHeight), path+" "+width).toBeLessThanOrEqual(height);
    }
  }
});
