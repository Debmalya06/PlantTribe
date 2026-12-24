import { test, expect } from "@playwright/test";
test("demo dashboards and mobile navigation", async ({ browser }) => {
  test.skip(!process.env.DEMO_PASSWORD, "Requires separate demo profile");
  for (const [username, paths] of [
    [
      "demoGarden",
      ["plants", "calendar", "doctor", "market", "orders", "settings"],
    ],
    ["demoGrower", ["inventory", "sales"]],
  ]) {
    const p = await browser.newPage({ viewport: { width: 360, height: 800 } });
    await p.goto("/login");
    await p.locator("[name=username]").fill(username);
    await p.locator("[name=password]").fill(process.env.DEMO_PASSWORD);
    await p.locator("form > button").click();
    await expect(p.locator("h1")).toContainText("Welcome");
    await p.getByRole("button", { name: "Menu", exact: true }).click();
    await expect(p.locator("nav")).toBeVisible();
    for (const path of paths) {
      await p.goto("/" + path);
      await p.waitForLoadState("networkidle");
      await expect(p.locator("main")).toBeVisible();
      expect(
        await p.evaluate(() => document.documentElement.scrollWidth),
        path,
      ).toBeLessThanOrEqual(360);
      if (path === "market") await p.screenshot({ path: "../.tools/shop.png" });
    }
    await p.close();
  }
});
