import { expect, test } from "@playwright/test";

test.describe("visual regression shell", () => {
  test("landing hero matches glass composition", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await expect(page.getByText("NEUROCART").first()).toBeVisible();
    await expect(page).toHaveScreenshot("landing-hero.png", {
      maxDiffPixelRatio: 0.08,
      fullPage: false,
    });
  });
});
