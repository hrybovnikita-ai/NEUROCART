import { expect, test, type Page } from "@playwright/test";

const viewports = [
  { name: "compact-320", width: 320, height: 720 },
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "1080p", width: 1920, height: 1080 },
  { name: "1440p", width: 2560, height: 1440 },
  { name: "4k", width: 3840, height: 2160 },
] as const;

async function assertNoHugeEmptyHero(page: Page) {
  const hero = page.getByRole("region", { name: "NEUROCART introduction" });
  if ((await hero.count()) === 0) return;
  const box = await hero.boundingBox();
  expect(box).toBeTruthy();
  if (!box) return;
  // Keep hero compact enough that content isn't drowned in empty space.
  expect(box.height).toBeLessThan(720);
}

async function assertNavbarPresent(page: Page) {
  const header = page.locator("header").first();
  await expect(header).toBeVisible();
  const box = await header.boundingBox();
  expect(box?.y ?? 99).toBeLessThan(24);
}

test.describe("visual polish across key surfaces", () => {
  for (const viewport of viewports) {
    test(`home shell stays dense at ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto("/");
      await expect(page.locator("body")).toBeVisible();
      await assertNavbarPresent(page);
      await assertNoHugeEmptyHero(page);
      await expect(page.getByRole("link", { name: "Home", exact: true }).first()).toBeVisible();
    });
  }

  test("marketing and auth remain readable on tablet and desktop", async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto("/features");
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.locator("h1").first()).toHaveCSS("color", "rgb(250, 250, 250)");

    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto("/sign-in");
    await expect(page.getByRole("heading", { name: /welcome back/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /sign in/i })).toBeVisible();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    const panel = dialog.locator(".nc-auth-panel").first();
    await expect(panel).toBeVisible();
    const box = await panel.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThan(280);
    expect(box?.width ?? 9999).toBeLessThanOrEqual(520);
  });

  test("auth form fits 320px without horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto("/sign-in");
    await expect(page.getByRole("heading", { name: /welcome back/i })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
    const panel = page.locator(".nc-auth-panel").first();
    const box = await panel.boundingBox();
    expect(box?.width ?? 999).toBeLessThanOrEqual(320);
  });
});
