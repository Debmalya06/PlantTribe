import { test, expect } from "@playwright/test";

test("phone chat fills the space above navigation and stays a desktop card", async ({ page }) => {
  const user = {role:"GARDENER", username:"gardener", token:"fixture", timezone:"Asia/Kolkata"};
  await page.addInitScript(u => sessionStorage.setItem("garden", JSON.stringify(u)), user);
  await page.route("**/api/**", r => r.fulfill({json: ({
    "/api/me": user, "/api/features": {},
    "/api/ai/conversations": {threads:[], enabled:true, provider:"OpenRouter"},
  })[new URL(r.request().url()).pathname] || []}));
  await page.setViewportSize({width:390,height:844});
  await page.goto("/calendar");
  const launch = page.locator(".chat-launch");
  const nav = page.locator(".quick-nav");
  const panel = page.locator(".chat-panel");
  await expect(launch).toBeVisible();
  const button = await launch.boundingBox();
  expect(button.y + button.height).toBeLessThan((await nav.boundingBox()).y);
  await launch.click();
  await expect(panel).toBeVisible();
  await expect(page.locator("main")).toBeHidden();
  for (const width of [390,320]) {
    await page.setViewportSize({width,height:width===390?844:568});
    const rect = await panel.boundingBox();
    expect(rect.width).toBe(width);
    expect(rect.y).toBe(0);
    expect(rect.height).toBeCloseTo((await nav.boundingBox()).y,0);
    await expect(panel.getByRole("textbox")).toBeInViewport();
  }
  await nav.getByText("Garden",{exact:true}).click();
  await expect(panel).toBeHidden();
  await page.setViewportSize({width:1440,height:900});
  await launch.click();
  await expect(panel).toHaveCSS("width","432px");
  await expect(page.locator("main")).toBeVisible();
});
