import { test, expect } from "@playwright/test";

test("password visibility works without submitting or losing text", async ({page}) => {
  await page.setViewportSize({width:360, height:800});
  for (const path of ["/login", "/register", "/admin/login", "/reset"]) {
    await page.goto(path);
    const password = page.getByLabel("Password", {exact:true});
    await expect(password).toHaveAttribute("type", "password");
    await password.fill("Sample!1234");
    await page.getByRole("button", {name:"Show password"}).click();
    await expect(password).toHaveAttribute("type", "text");
    await expect(password).toHaveValue("Sample!1234");
    await page.getByRole("button", {name:"Hide password"}).click();
    await expect(password).toHaveAttribute("type", "password");
    await expect(password).toHaveValue("Sample!1234");
    expect(new URL(page.url()).pathname).toBe(path);
  }
});
