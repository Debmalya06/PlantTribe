import { test, expect } from "@playwright/test";

test("admin can promote and restore a farmer with confirmation", async ({
  browser,
}) => {
  test.skip(
    !process.env.ISOLATED_E2E || !process.env.QA_ADMIN_PASSWORD,
    "Requires an isolated administrator fixture",
  );
  const member = await browser.newPage();
  const admin = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  const username = "farmer" + Date.now();
  const password = "member-test-password";
  await member.goto("/register");
  await member.locator("select").selectOption("FARMER");
  for (const [key, value] of Object.entries({
    firstName: "Sample",
    lastName: "Grower",
    username,
    email: username + "@example.org",
    password,
  })) {
    await member.locator("[name=" + key + "]").fill(value);
  }
  await member.locator("form button").click();
  await expect(member.locator("h1")).toContainText("Welcome");
  async function login(page, user, pwd) {
    await page.goto("/login");
    await page.locator("[name=username]").fill(user);
    await page.locator("[name=password]").fill(pwd);
    await page.locator("form button").click();
  }
  await login(admin, "admin", process.env.QA_ADMIN_PASSWORD);
  await admin.getByText("Manage users", { exact: true }).click();
  await admin.getByLabel("Find an account").fill(username);
  const promote = admin.getByRole("button", { name: "Promote to admin" });
  const demote = admin.getByRole("button", { name: "Demote to farmer" });
  admin.once("dialog", (dialog) => dialog.dismiss());
  await promote.click();
  await expect(promote).toBeVisible();
  admin.once("dialog", (dialog) => dialog.accept());
  await promote.click();
  await expect(demote).toBeVisible();
  await expect(
    admin.getByText(
      new RegExp("Changed role for " + username + ".*from FARMER to ADMIN"),
    ),
  ).toBeVisible();
  await member.reload();
  await member.waitForURL("**/login");
  await login(member, username, password);
  await expect(member.locator("h1")).toHaveText("Administration");
  await member.getByText("Manage users", { exact: true }).click();
  await expect(member.getByRole("button", { name: /Demote/ })).toHaveCount(0);
  admin.once("dialog", (dialog) => dialog.accept());
  await demote.click();
  await expect(promote).toBeVisible();
  await expect(
    admin.getByText(
      new RegExp("Changed role for " + username + ".*from ADMIN to FARMER"),
    ),
  ).toBeVisible();
  expect(
    await admin.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await member.reload();
  await member.waitForURL("**/login");
  await login(member, username, password);
  await expect(member.locator("h1")).toContainText("Welcome");
  await member.goto("/inventory");
  await expect(member.locator("h1")).toHaveText("My products");
  await member.close();
  await admin.close();
});
