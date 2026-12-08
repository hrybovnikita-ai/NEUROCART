import { defineConfig, devices } from "@playwright/test";
import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: ".env.local", quiet: true });
const aiEnginePort = 3120;
const ci = Boolean(process.env.CI);
const allProjects = [
  { name: "desktop-chromium", port: 3108, device: devices["Desktop Chrome"] },
  { name: "desktop-firefox", port: 3109, device: devices["Desktop Firefox"] },
  { name: "mobile-chromium", port: 3110, device: devices["Pixel 7"] },
  { name: "mobile-webkit", port: 3111, device: devices["iPhone 13"] },
];
const projects = ci
  ? allProjects.filter((project) => project.name === "desktop-chromium")
  : allProjects;

export default defineConfig({
  testDir: "tests/e2e",
  // CI runs desktop Chromium against the same committed baseline as local Windows.
  snapshotPathTemplate: ci
    ? "{testDir}/{testFilePath}-snapshots/{arg}-{projectName}-win32{ext}"
    : undefined,
  fullyParallel: false,
  workers: 1,
  retries: ci ? 1 : 0,
  timeout: 30000,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: projects.map(({ name, port, device }) => ({
    name,
    use: { ...device, baseURL: `http://localhost:${port}` },
  })),
  webServer: [
    {
      command: `${process.env.PYTHON ?? "python"} -m uvicorn main:app --host 127.0.0.1 --port ${aiEnginePort}`,
      url: `http://127.0.0.1:${aiEnginePort}/health`,
      cwd: resolve(process.cwd(), "..", "ai-engine"),
      reuseExistingServer: !ci,
    },
    ...projects.map(({ port }) => ({
      command: `node node_modules/next/dist/bin/next start -p ${port}`,
      url: `http://localhost:${port}/sign-in`,
      reuseExistingServer: !ci,
      env: {
        ...process.env,
        DATABASE_URL: process.env.DATABASE_URL ?? "",
        AI_ENGINE_URL: `http://127.0.0.1:${aiEnginePort}`,
        BETTER_AUTH_URL: `http://localhost:${port}`,
        BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET ?? "playwright-secret-with-32-characters",
        REDIS_URL: process.env.REDIS_URL ?? "",
        VALKEY_URL: process.env.VALKEY_URL ?? "",
        // Force deterministic OAuth-off state for E2E assertions (local .env.local may contain keys).
        GOOGLE_CLIENT_ID: "",
        GOOGLE_CLIENT_SECRET: "",
      },
    })),
  ],
});
