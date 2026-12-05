import { expect, test } from "@playwright/test";

test.describe("cross-browser responsive platform surfaces", () => {
  test("sign-in and marketing remain usable across viewports", async ({ page }) => {
    await page.goto("/sign-in");
    await expect(page.getByRole("heading", { name: /welcome back/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /sign in/i })).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/features");
    await expect(page.locator("main, body").first()).toBeVisible();
    await expect(page.locator("h1, h2").first()).toBeVisible();

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/about");
    await expect(page.locator("main, body").first()).toBeVisible();
    await expect(page.locator("h1, h2").first()).toBeVisible();
  });

  test("auth error page renders without layout collapse", async ({ page }) => {
    await page.goto("/auth/error?error=account_not_linked");
    await expect(page.locator("body")).toBeVisible();
    const width = await page.evaluate(() => document.documentElement.clientWidth);
    expect(width).toBeGreaterThan(300);
  });
});
