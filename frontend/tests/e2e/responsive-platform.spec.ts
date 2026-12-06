import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { name: "phone-320", width: 320, height: 568 },
  { name: "phone-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "laptop-1366", width: 1366, height: 768 },
  { name: "desktop-1920", width: 1920, height: 1080 },
  { name: "uhd-3840", width: 3840, height: 2160 },
] as const;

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

  for (const viewport of VIEWPORTS) {
    test(`public surfaces remain usable at ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto("/");
      await expect(page.locator("body")).toBeVisible();
      const metrics = await page.evaluate(() => ({
        clientWidth: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
      }));
      expect(metrics.clientWidth).toBeGreaterThanOrEqual(Math.min(viewport.width, 320));
      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth + 48);

      await page.goto("/sign-in");
      await expect(page.getByRole("heading", { name: /welcome back/i })).toBeVisible();
      await expect(page.getByRole("button", { name: /sign in/i })).toBeVisible();
    });
  }

  test("auth error page renders without layout collapse", async ({ page }) => {
    await page.goto("/auth/error?error=account_not_linked");
    await expect(page.locator("body")).toBeVisible();
    const width = await page.evaluate(() => document.documentElement.clientWidth);
    expect(width).toBeGreaterThan(300);
  });
});
