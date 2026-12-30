import { test, expect } from "@playwright/test";

test("a farmer can apply, receive feedback, reapply and gain access after approval", async ({
  browser,
}) => {
  test.skip(
    !process.env.ISOLATED_E2E || !process.env.QA_ADMIN_PASSWORD,
    "Requires an isolated administrator fixture",
  );
  test.skip(process.env.FARMER_ENABLED !== "true", "Requires Farmer features");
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
  await member.locator("form > button").click();
  await expect(member.locator("h1")).toContainText("Welcome");
  async function login(page, user, pwd) {
    await page.goto("/login");
    await page.locator("[name=username]").fill(user);
    await page.locator("[name=password]").fill(pwd);
    await page.locator("form > button").click();
  }
  await member.goto("/admin");
  await expect(member.locator("h1")).toHaveText("Access denied");
  await member.goto("/apply-admin");
  await member.locator("textarea").fill("Help review plant listings");
  await member.getByText("Submit application").click();
  await expect(member.getByText("Pending review")).toBeVisible();
  await login(admin, "admin", process.env.QA_ADMIN_PASSWORD);
  await admin.waitForURL("**/admin");
  await admin.goto("/admin/applications");
  const request = admin.locator("article").filter({ hasText: username });
  await request
    .locator("textarea")
    .fill("Please describe your responsibilities");
  admin.once("dialog", (dialog) => dialog.accept());
  await request.getByText("Reject", { exact: true }).click();
  await expect(request).toHaveCount(0);
  await member.reload();
  await expect(
    member.getByText(/Please describe your responsibilities/),
  ).toBeVisible();
  await member
    .locator("textarea")
    .fill("I will check reported products and manage the review queue.");
  await member.getByText("Apply again").click();
  await expect(member.getByText("Pending review")).toBeVisible();
  await admin.reload();
  admin.once("dialog", (dialog) => dialog.dismiss());
  await request.getByText("Approve", { exact: true }).click();
  await expect(request).toBeVisible();
  admin.once("dialog", (dialog) => dialog.accept());
  await request.getByText("Approve", { exact: true }).click();
  await expect(request).toHaveCount(0);
  await admin.goto("/admin");
  await admin.getByText("Manage users", { exact: true }).click();
  await admin.getByLabel("Find an account").fill(username);

  const demote = admin.getByRole("button", { name: "Demote to farmer" });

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
  await expect(demote).toHaveCount(0);
  await expect(
    admin.getByText(
      new RegExp("Changed role for " + username + ".*from ADMIN to FARMER"),
    ),
  ).toBeVisible();
  expect(
    await admin.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await member.reload();
  await member.waitForURL(/\/login$/);
  await login(member, username, password);
  await expect(member.locator("h1")).toContainText("Welcome");
  await member.goto("/inventory");
  await expect(member.locator("h1")).toHaveText("My products");
  await member.close();
  await admin.close();
});
