import { expect, test } from "@playwright/test";

/**
 * Lightweight WCAG-oriented checks without paid services.
 * Validates landmarks, focusable controls, and contrast-friendly theme tokens on public pages.
 */
test.describe("accessibility smoke", () => {
  test("landing exposes main landmark and skip-friendly structure", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("main, [role='main'], #main-content").first()).toBeVisible({ timeout: 30_000 });
    const html = page.locator("html");
    await expect(html).toHaveAttribute("lang", /./);
  });

  test("primary interactive controls are keyboard focusable", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("main, [role='main'], #main-content").first()).toBeVisible({ timeout: 30_000 });
    const control = page.locator("a[href], button, [role='button'], input, select, textarea").first();
    await expect(control).toBeVisible();
    await control.focus();
    await expect(control).toBeFocused();
  });

  test("theme tokens keep electric purple / neon lime CSS variables", async ({ page }) => {
    await page.goto("/");
    const tokens = await page.evaluate(() => {
      const styles = getComputedStyle(document.documentElement);
      return {
        purple: styles.getPropertyValue("--nc-purple").trim(),
        lime: styles.getPropertyValue("--nc-lime").trim(),
        card: styles.getPropertyValue("--radius-card").trim(),
        cta: styles.getPropertyValue("--radius-cta").trim(),
      };
    });
    expect(tokens.purple.toLowerCase()).toContain("a855f7");
    expect(tokens.lime.toLowerCase()).toContain("a3e635");
    expect(tokens.card).toContain("15");
    expect(tokens.cta).toContain("25");
  });
});
