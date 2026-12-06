import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { Client } from "pg";

const accounts: string[] = [];
test.afterEach(async () => {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    for (const email of accounts.splice(0)) {
      await db.query('DELETE FROM "OrderItem" WHERE "ownerId" IN (SELECT id FROM "user" WHERE email = $1)', [email]);
      await db.query('DELETE FROM "Order" WHERE "ownerId" IN (SELECT id FROM "user" WHERE email = $1)', [email]);
      await db.query('DELETE FROM "Product" WHERE "ownerId" IN (SELECT id FROM "user" WHERE email = $1)', [email]);
      await db.query('DELETE FROM "WorkspaceMember" WHERE "workspaceId" IN (SELECT id FROM "Workspace" WHERE "ownerId" IN (SELECT id FROM "user" WHERE email = $1))', [email]);
      await db.query('DELETE FROM "Workspace" WHERE "ownerId" IN (SELECT id FROM "user" WHERE email = $1)', [email]);
      await db.query('DELETE FROM "FeatureFlag" WHERE "ownerId" IN (SELECT id FROM "user" WHERE email = $1)', [email]);
      await db.query('DELETE FROM "OnboardingState" WHERE "userId" IN (SELECT id FROM "user" WHERE email = $1)', [email]);
      await db.query('DELETE FROM "user" WHERE email = $1', [email]);
    }
  } finally { await db.end(); }
});

async function openForm(page: Page, mode: "Sign In" | "Sign Up") {
  await page.goto(mode === "Sign In" ? "/sign-in" : "/sign-up");
  return page.getByRole("dialog");
}

async function openProfileMenu(page: Page) {
  const trigger = page.getByRole("button", { name: "Profile menu" });
  await expect(trigger).toBeVisible();
  if (!(await page.getByRole("button", { name: "Sign Out" }).isVisible().catch(() => false))) {
    await trigger.click();
  }
  await expect(page.getByRole("button", { name: "Sign Out" })).toBeVisible();
}

async function signOut(page: Page) {
  await openProfileMenu(page);
  await page.getByRole("button", { name: "Sign Out" }).click();
}

async function navigateTo(page: Page, label: string) {
  const sidebarNav = () =>
    page.getByRole("complementary", { name: "Workspace navigation" }).getByRole("button", { name: label, exact: true });

  let navItem = sidebarNav();
  if (!(await navItem.isVisible().catch(() => false))) {
    const openMenu = page.getByRole("button", { name: "Open menu", exact: true });
    await expect(openMenu).toBeVisible();
    await openMenu.click();
    await expect(page.getByRole("button", { name: "Close menu", exact: true })).toBeVisible();
    navItem = sidebarNav();
    await expect(navItem).toBeVisible();
  }
  try {
    await navItem.scrollIntoViewIfNeeded({ timeout: 8000 });
  } catch {
    /* WebKit may report animated sidebar nodes as unstable */
  }
  await navItem.click({ force: true, timeout: 15000 });
}

async function register(page: Page) {
  const email = `browser-${randomUUID()}@example.com`;
  const password = randomUUID();
  const name = "Alex Browser Tester";
  accounts.push(email);
  const dialog = await openForm(page, "Sign Up");
  await dialog.getByLabel("Name", { exact: true }).fill(name);
  await dialog.getByLabel("Email", { exact: true }).fill(email);
  await dialog.getByLabel("Password", { exact: true }).fill(password);
  await dialog.getByLabel("Confirm password", { exact: true }).fill(password);
  await dialog.getByRole("checkbox", { name: /Terms of Service/i }).check();
  await dialog.getByRole("button", { name: "Sign Up", exact: true }).click();
  await expect(page).toHaveURL("/dashboard", { timeout: 20_000 });
  await expect(page.getByRole("button", { name: "Profile menu" })).toBeVisible();
  // Guided tour must never trap E2E interactions.
  const tourSkip = page.getByRole("dialog", { name: "Product tour" }).getByRole("button", { name: "Skip" });
  if (await tourSkip.isVisible().catch(() => false)) {
    await tourSkip.click();
    await expect(page.getByRole("dialog", { name: "Product tour" })).toHaveCount(0);
  }
  return { email, password, name };
}

async function api(
  page: Page,
  method: string,
  path: string,
  body?: Record<string, unknown>
) {
  return page.evaluate(async ({ method, path, body }) => {
    const response = await fetch(path, {
      method,
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, body: await response.json() };
  }, { method, path, body });
}

test("guests see the demo dashboard and authentication is required for restricted sections", async ({ page, request }) => {
  test.setTimeout(60_000);
  const primaryNav = () => page.locator('nav[aria-label="Primary"]').filter({ visible: true });
  const guestOverview = async (path: string) => {
    const response = await request.get(path);
    const body = await response.text();
    expect(body).toContain("Total Products");
    expect(body).toContain("2,845");
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Performance Overview" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Predictive Analytics" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Artificial Intelligence Modules" })).toBeVisible();
    await page.getByRole("button", { name: "Open menu", exact: true }).click();
    await expect(page.locator("aside").getByRole("navigation")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Open menu", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Sign In", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Sign Up", exact: true })).toBeVisible();
    await expect(page.getByText("Guest access", { exact: true })).toBeVisible();
  };

  await guestOverview("/");
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/sign-in/, { timeout: 15_000 });
  await expect(page.getByRole("dialog", { name: "Welcome back" })).toBeVisible();

  await page.goto("/");
  await primaryNav().getByRole("link", { name: "Features", exact: true }).click();
  await expect(page).toHaveURL("/features");
  await expect(page.getByRole("heading", { name: /AI commerce/i })).toBeVisible();
  await primaryNav().getByRole("link", { name: "AI Engine", exact: true }).click();
  await expect(page).toHaveURL("/ai-engine");
  await expect(page.getByRole("heading", { name: /commerce intelligence/i })).toBeVisible();
  await primaryNav().getByRole("link", { name: "About", exact: true }).click();
  await expect(page).toHaveURL("/about");
  await expect(page.getByRole("heading", { name: /intelligent commerce/i })).toBeVisible();
  await page.goto("/");
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "Discover Features", exact: true }).click({ force: true });
  await expect(page).toHaveURL("/features");
  await page.goto("/");
  await page.getByRole("region", { name: "NEUROCART introduction" }).getByRole("link", { name: "Explore AI Engine", exact: true }).click();
  await expect(page).toHaveURL("/ai-engine");
  await page.goto("/");
  await page.getByRole("link", { name: "Sign In", exact: true }).click();
  await expect(page).toHaveURL("/sign-in");
  await expect(page.getByRole("dialog", { name: "Welcome back" })).toBeVisible();
  await page.goto("/");
  await page.getByRole("link", { name: "Sign Up", exact: true }).click();
  await expect(page).toHaveURL("/sign-up");
  await expect(page.getByRole("dialog", { name: "Create your account" })).toBeVisible();
  await page.goto("/");

  const sessionResponse = await request.get("/api/auth/get-session");
  expect(await sessionResponse.json()).toBeNull();
  for (const path of [
    "/api/products",
    "/api/customers",
    "/api/orders",
    "/api/analytics/sales",
    "/api/recommendations",
    "/api/datasets",
  ]) {
    expect((await request.get(path)).status()).toBe(401);
  }
  expect((await request.post("/api/ai/visual-search")).status()).toBe(401);
  const healthResponse = await request.get("/api/system/health");
  expect(healthResponse.status()).toBe(200);
  expect(await healthResponse.json()).toMatchObject({
    database: "online",
    aiEngine: "online",
  });

  for (const feature of ["Products", "Analytics", "AI Recommendations", "Datasets", "Settings"]) {
    await navigateTo(page, feature);
    const dialog = page.getByRole("dialog", { name: "Welcome back" });
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL("/sign-in");
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL("/");
  }
});

test("signup, owner-scoped commerce APIs, persistence, logout, back navigation and signin", async ({ page, context }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", error => {
    if (error.message.includes("access control checks")) return;
    errors.push(error.message);
  });
  const { email, password, name } = await register(page);
  const productResult = await api(page, "POST", "/api/products", {
    name: "E2E Jacket",
    sku: `JACKET-${randomUUID()}`,
    price: 5.25,
    stock: 5,
    category: "Outerwear",
  });
  expect(productResult.status).toBe(201);
  const product = productResult.body as { id: string; stock: number };
  const productPatch = await api(page, "PATCH", `/api/products/${product.id}`, { name: "Updated E2E Jacket" });
  expect(productPatch.status).toBe(200);
  expect((productPatch.body as { name: string }).name).toBe("Updated E2E Jacket");
  const productList = await api(page, "GET", "/api/products?page=1&limit=5&category=Outerwear");
  expect(productList.status).toBe(200);
  expect((productList.body as { pagination: { total: number } }).pagination.total).toBe(1);

  const spareProductResult = await api(page, "POST", "/api/products", {
    name: "E2E Scarf",
    sku: `SCARF-${randomUUID()}`,
    price: 3,
    stock: 4,
    category: "Accessories",
  });
  expect(spareProductResult.status).toBe(201);
  const spareProduct = spareProductResult.body as { id: string };

  const customerResult = await api(page, "POST", "/api/customers", {
    name: "E2E Customer",
    email: `customer-${randomUUID()}@example.com`,
  });
  expect(customerResult.status).toBe(201);
  const customer = customerResult.body as { id: string };
  expect((await api(page, "PATCH", `/api/customers/${customer.id}`, { company: "NEUROCART Tests" })).status).toBe(200);

  const orderResult = await api(page, "POST", "/api/orders", {
    customerId: customer.id,
    currency: "USD",
    items: [{ productId: product.id, quantity: 2 }],
  });
  expect(orderResult.status).toBe(201);
  const order = orderResult.body as { id: string; total: string; status: string };
  expect(Number(order.total)).toBe(10.5);
  expect((await api(page, "GET", `/api/orders/${order.id}`)).status).toBe(200);
  expect((await api(page, "GET", "/api/analytics/sales")).status).toBe(200);
  const recommendations = await api(page, "GET", `/api/recommendations?customerId=${customer.id}`);
  expect(recommendations.status).toBe(200);
  expect((recommendations.body as Array<{ id: string }>).some((item) => item.id === product.id)).toBe(false);
  expect((recommendations.body as Array<{ id: string }>).some((item) => item.id === spareProduct.id)).toBe(true);
  expect((recommendations.body as Array<{ id: string; score: number }>).find((item) => item.id === spareProduct.id)?.score).toEqual(expect.any(Number));

  const profileGet = await api(page, "GET", "/api/profile");
  expect(profileGet.status).toBe(200);
  expect((profileGet.body as { email: string }).email).toBe(email);
  const profilePatch = await api(page, "PATCH", "/api/profile", { company: "NEUROCART E2E", bio: "Workspace sync check" });
  expect(profilePatch.status).toBe(200);
  expect((profilePatch.body as { company: string | null }).company).toBe("NEUROCART E2E");

  const settingsGet = await api(page, "GET", "/api/settings");
  expect(settingsGet.status).toBe(200);
  const settingsPatch = await api(page, "PATCH", "/api/settings", {
    lowStockThreshold: 8,
    preferredCurrency: "USD",
    dashboardRangeDays: 30,
    emailNotifications: true,
  });
  expect(settingsPatch.status).toBe(200);
  expect((settingsPatch.body as { lowStockThreshold: number }).lowStockThreshold).toBe(8);

  const inventory = await api(page, "GET", "/api/inventory");
  expect(inventory.status).toBe(200);
  expect((inventory.body as { summary: { products: number } }).summary.products).toBeGreaterThanOrEqual(2);

  const notifications = await api(page, "GET", "/api/notifications?page=1&limit=10");
  expect(notifications.status).toBe(200);
  expect((notifications.body as { unread: number }).unread).toBeGreaterThanOrEqual(1);
  expect((await api(page, "POST", "/api/notifications")).status).toBe(200);

  const predictions = await api(page, "GET", "/api/ai/predictions?page=1&limit=10&kind=recommendations");
  expect(predictions.status).toBe(200);
  expect((predictions.body as { total: number }).total).toBeGreaterThanOrEqual(1);
  expect((await api(page, "GET", "/api/ai/monitoring?limit=5")).status).toBe(200);
  const inventoryIntel = await api(page, "GET", "/api/ai/inventory-intelligence");
  expect(inventoryIntel.status).toBe(200);

  const aiModels = await api(page, "GET", "/api/ai/models");
  expect(aiModels.status).toBe(200);
  expect((aiModels.body as { items: Array<{ key: string }> }).items.some((item) => item.key === "recommendations")).toBe(true);
  expect((await api(page, "GET", "/api/ai/training-datasets")).status).toBe(200);
  expect((await api(page, "GET", "/api/ai/executions?limit=10")).status).toBe(200);
  expect((await api(page, "GET", "/api/system/api-monitor")).status).toBe(200);
  const queuedTrain = await api(page, "POST", "/api/system/jobs", { kind: "ai.train.recommendations" });
  expect(queuedTrain.status).toBe(202);
  expect((queuedTrain.body as { kind: string }).kind).toBe("ai.train.recommendations");

  await navigateTo(page, "Settings");
  await expect(page.getByRole("heading", { name: "Settings", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Account" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Security" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save Changes" })).toBeVisible();
  const settingsBundle = await api(page, "GET", "/api/settings/bundle");
  expect(settingsBundle.status).toBe(200);
  expect((settingsBundle.body as { settings: { themePreset: string } }).settings.themePreset).toBeTruthy();
  expect((settingsBundle.body as { database: { host: string } }).database.host).not.toMatch(/@|postgresql|postgres:\/\//i);
  await page.getByRole("button", { name: "Appearance" }).click();
  await expect(page.getByText("Theme mode")).toBeVisible();
  await page.getByRole("button", { name: "AI Settings" }).click();
  await expect(page.getByText("Preferred framework")).toBeVisible();
  await page.getByRole("button", { name: "Data & Privacy" }).click();
  await expect(page.getByRole("button", { name: "Clear AI history" })).toBeVisible();
  const settingsHubPatch = await api(page, "PATCH", "/api/settings", {
    loginAlerts: true,
    themePreset: "neurocart-dark",
  });
  expect(settingsHubPatch.status).toBe(200);
  expect((await api(page, "GET", "/api/settings/sessions")).status).toBe(200);
  await navigateTo(page, "AI Models");
  await expect(page.getByRole("heading", { name: "AI Prediction History" })).toBeVisible();

  await navigateTo(page, "Products");
  await expect(page.getByRole("heading", { name: "Your Products" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Updated E2E Jacket" })).toBeVisible();
  await page.getByLabel("Product name").fill("Dashboard Product");
  await page.getByLabel("SKU").fill(`DASH-${randomUUID()}`);
  await page.getByLabel("Price (USD)").fill("12.50");
  await page.getByLabel("Stock").fill("3");
  await page.getByRole("button", { name: "Create product" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard Product" })).toBeVisible();

  await navigateTo(page, "AI Recommendations");
  await expect(page.getByRole("heading", { name: "AI Recommendations" })).toBeVisible();
  await expect(page.getByText("E2E Scarf", { exact: true })).toBeVisible();
  await page.getByLabel("Personalize for a customer").selectOption({ label: "E2E Customer" });
  await expect(page.getByText("Updated E2E Jacket", { exact: true })).toHaveCount(0);
  await navigateTo(page, "Visual Search");
  await expect(page.getByRole("heading", { name: "Visual Search" })).toBeVisible();
  await page.route("**/api/ai/visual-search", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      model: "ResNet18",
      totalResults: 1,
      results: [{ product: "similar-jacket", image: "similar-jacket.png", similarity: 92.4 }],
    }),
  }));
  await page.locator("#visual-search-image").setInputFiles({
    name: "query.png",
    mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jC9sAAAAASUVORK5CYII=", "base64"),
  });
  await page.getByRole("button", { name: "Find similar products" }).click();
  await expect(page.getByText("similar-jacket", { exact: true })).toBeVisible();
  expect((await api(page, "PATCH", `/api/orders/${order.id}`, { status: "CANCELLED" })).status).toBe(200);
  const cancelledList = await api(page, "GET", "/api/orders?status=CANCELLED&page=1&limit=10");
  expect((cancelledList.body as { pagination: { total: number } }).pagination.total).toBe(1);
  const restoredProduct = await api(page, "GET", `/api/products/${product.id}`);
  expect((restoredProduct.body as { stock: number }).stock).toBe(5);
  expect((await api(page, "DELETE", `/api/products/${product.id}`)).status).toBe(409);
  expect((await api(page, "DELETE", `/api/orders/${order.id}`)).status).toBe(200);
  expect((await api(page, "DELETE", `/api/products/${product.id}`)).status).toBe(200);
  expect((await api(page, "DELETE", `/api/products/${spareProduct.id}`)).status).toBe(200);
  expect((await api(page, "DELETE", `/api/customers/${customer.id}`)).status).toBe(200);

  const datasetResult = await api(page, "POST", "/api/datasets", {
    name: "E2E dataset",
    rowCount: 3,
    metadata: { origin: "playwright" },
  });
  expect(datasetResult.status).toBe(201);
  const dataset = datasetResult.body as { id: string };
  expect((await api(page, "GET", "/api/datasets?page=1&limit=10")).status).toBe(200);
  expect((await api(page, "PATCH", `/api/datasets/${dataset.id}`, { rowCount: 4 })).status).toBe(200);
  expect((await api(page, "DELETE", `/api/datasets/${dataset.id}`)).status).toBe(200);
  expect((await api(page, "GET", "/api/system/health")).status).toBe(200);
  expect((await api(page, "DELETE", `/api/products/${product.id}`)).status).toBe(404);

  await expect(page.locator("header").getByText(name, { exact: true })).toHaveText(name);
  await expect(page.getByText("Admin", { exact: true })).toHaveCount(0);
  await expect(page.locator("aside").getByText(email, { exact: true })).toHaveText(email);
  await navigateTo(page, "Overview");
  // Wait for URL sync — Overview clears ?page= before reload can restore another workspace.
  await expect(page).toHaveURL(/\/dashboard\/?$/);
  await expect(page.getByRole("heading", { name: /Business Overview/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Profile menu" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Business Overview/ })).toBeVisible();
  await expect(page.getByText("Live account data")).toBeVisible();
  await page.goto("/dashboard");
  await page.goto("/");
  const secondTab = await context.newPage();
  await secondTab.goto("/dashboard");
  await expect(secondTab.getByRole("button", { name: "Profile menu" })).toBeVisible();
  await signOut(page);
  await expect(page).toHaveURL("/");
  // Firefox can keep a soft-cached dashboard shell; wait for session cookies to clear first.
  await expect
    .poll(async () => {
      const cookies = await context.cookies();
      return cookies.some((cookie) => /session_token|session_data/i.test(cookie.name));
    }, { timeout: 10_000 })
    .toBe(false);
  await secondTab.goto(`/dashboard?signedOut=${Date.now()}`, { waitUntil: "domcontentloaded" });
  await expect(secondTab).toHaveURL(/\/sign-in/, { timeout: 15_000 });
  await expect(secondTab.getByRole("dialog", { name: "Welcome back" })).toBeVisible();
  await secondTab.close();
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Sign Up", exact: true })).toBeVisible();
  const dialog = await openForm(page, "Sign In");
  await dialog.getByLabel("Email", { exact: true }).fill(email);
  await dialog.getByLabel("Password", { exact: true }).fill(password);
  await dialog.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page).toHaveURL("/dashboard", { timeout: 30_000 });
  await expect(page.locator("header").getByText(name, { exact: true })).toHaveText(name);
  expect(errors).toEqual([]);
});

test("required, email, password and whitespace-name validation; accessible modal", async ({ page }) => {
  const providerRequests: string[] = [];
  page.on("request", request => {
    if (request.url().endsWith("/api/auth/providers")) providerRequests.push(request.url());
  });
  const dialog = await openForm(page, "Sign Up");
  const submit = dialog.getByRole("button", { name: "Sign Up", exact: true });
  await submit.click();
  await expect(dialog.getByLabel("Name", { exact: true })).toBeFocused();
  await dialog.getByLabel("Name", { exact: true }).fill("Test User");
  await dialog.getByLabel("Email", { exact: true }).fill("invalid");
  await submit.click();
  expect(await dialog.getByLabel("Email", { exact: true }).evaluate((el: HTMLInputElement) => el.validity.typeMismatch)).toBe(true);
  await dialog.getByLabel("Email", { exact: true }).fill("validation@example.com");
  await dialog.getByLabel("Password", { exact: true }).pressSequentially("short");
  await submit.click();
  expect(await dialog.getByLabel("Password", { exact: true }).evaluate((el: HTMLInputElement) => el.validity.tooShort)).toBe(true);
  const signupPassword = randomUUID();
  await dialog.getByLabel("Password", { exact: true }).fill(signupPassword);
  await dialog.getByLabel("Confirm password", { exact: true }).fill(signupPassword);
  await dialog.getByLabel("Name", { exact: true }).fill("   ");
  await submit.click();
  await expect(dialog.getByRole("alert")).toHaveText("Please enter your name.");
  const googleButton = dialog.getByRole("button", { name: /Google|Continue with Google/i });
  await expect(googleButton).toBeVisible();
  expect(providerRequests).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("link", { name: "Sign Up", exact: true })).toBeVisible();
});

test("invalid credentials and network failure show recoverable errors", async ({ page }) => {
  const { email } = await register(page);
  await signOut(page);
  await expect(page).toHaveURL("/");
  const dialog = await openForm(page, "Sign In");
  await dialog.getByLabel("Email", { exact: true }).fill(email);
  await dialog.getByLabel("Password", { exact: true }).fill(randomUUID());
  const submit = dialog.getByRole("button", { name: "Sign In", exact: true });
  await submit.click();
  await expect(dialog.getByRole("alert")).toBeVisible({ timeout: 15_000 });
  await expect(submit).toBeEnabled();
  await expect(page).toHaveURL("/sign-in");
  await page.route("**/api/auth/sign-in/email", route => route.abort("failed"));
  await submit.click();
  await expect(dialog.getByText("Unable to connect. Please try again.", { exact: true })).toBeVisible();
  await expect(submit).toBeEnabled();
  await page.unroute("**/api/auth/sign-in/email");
});

test("sign-in offers remember me and visible Google disabled state", async ({ page }) => {
  const dialog = await openForm(page, "Sign In");
  await expect(dialog.getByLabel("Remember me")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Forgot password?", exact: true })).toBeVisible();
  const googleButton = dialog.getByRole("button", { name: /Google|Continue with Google/i });
  await expect(googleButton).toBeVisible();
  await expect(googleButton).toHaveCSS("border-width", "1px");
});

test("responsive layouts and failed logout preserve session", async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  const { email } = await register(page);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByRole("button", { name: "Profile menu" })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await navigateTo(page, "Overview");
    await page.getByRole("button", { name: "Open menu", exact: true }).click();
    await expect(page.getByRole("button", { name: "Close menu", exact: true })).toBeVisible();
    await expect(
      page.getByRole("complementary", { name: "Workspace navigation" }).getByText(email, { exact: true })
    ).toBeVisible();
    await page.getByRole("button", { name: "Close menu", exact: true }).click();
    await expect(page.getByRole("button", { name: "Open menu", exact: true })).toBeVisible();
    await navigateTo(page, "Products");
  }
  await page.screenshot({ path: testInfo.outputPath("dashboard.png"), fullPage: true });
  await page.keyboard.press("Escape");
  if (await page.getByRole("button", { name: "Close menu", exact: true }).isVisible().catch(() => false)) {
    await page.getByRole("button", { name: "Close menu", exact: true }).click();
  }
  await page.route("**/api/auth/sign-out", route => route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ message: "Temporary failure" }) }));
  await openProfileMenu(page);
  await page.getByRole("button", { name: "Sign Out" }).click();
  await expect(page.locator("header").getByRole("alert")).toHaveText("Unable to sign out. Try again.");
  await expect(page.getByRole("button", { name: "Sign Out" })).toBeEnabled();
  await page.unroute("**/api/auth/sign-out");
  await page.getByRole("button", { name: "Sign Out" }).click();
  await expect(page).toHaveURL("/");
});

test("five studio modules are reachable and authenticated APIs respond", async ({ page }) => {
  test.setTimeout(120_000);
  await register(page);

  for (const label of [
    "AI Data Studio",
    "AI Model Studio",
    "AI Dynamic Pricing",
    "Smart Inventory Management",
    "Developer Control Center",
  ]) {
    await navigateTo(page, label);
    await expect(page.getByRole("heading", { name: label, exact: true })).toBeVisible({ timeout: 20_000 });
    await expect.poll(() => new URL(page.url()).searchParams.get("page")).toBe(label);
  }

  await page.goto("/dashboard?page=AI%20Data%20Studio");
  await expect(page.getByRole("heading", { name: "AI Data Studio", exact: true })).toBeVisible({ timeout: 20_000 });

  const control = await api(page, "GET", "/api/studio/control");
  expect(control.status).toBe(200);
  expect((control.body as { postgresql: string }).postgresql).toBeTruthy();

  const data = await api(page, "GET", "/api/studio/data");
  expect(data.status).toBe(200);
  expect(Array.isArray(data.body)).toBe(true);

  const models = await api(page, "GET", "/api/studio/models");
  expect(models.status).toBe(200);
  expect((models.body as { versions: unknown[] }).versions).toBeTruthy();

  const pricing = await api(page, "GET", "/api/studio/pricing");
  expect(pricing.status).toBe(200);

  const inventory = await api(page, "POST", "/api/studio/inventory", { leadDays: 7, notify: false });
  expect(inventory.status).toBe(200);
  expect((inventory.body as { products: unknown[] }).products).toBeTruthy();
});
