import { defineConfig, devices } from "@playwright/test";
import { config } from "dotenv";
import { resolve } from "node:path";

config({ path: ".env.local", quiet: true });
const aiEnginePort = 3120;
const projects = [
  { name: "desktop-chromium", port: 3108, device: devices["Desktop Chrome"] },
  { name: "desktop-firefox", port: 3109, device: devices["Desktop Firefox"] },
  { name: "mobile-chromium", port: 3110, device: devices["Pixel 7"] },
  { name: "mobile-webkit", port: 3111, device: devices["iPhone 13"] },
];

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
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
      reuseExistingServer: false,
    },
    ...projects.map(({ port }) => ({
      command: `node node_modules/next/dist/bin/next start -p ${port}`,
      url: `http://localhost:${port}/sign-in`,
      reuseExistingServer: false,
      env: {
        AI_ENGINE_URL: `http://127.0.0.1:${aiEnginePort}`,
        BETTER_AUTH_URL: `http://localhost:${port}`,
        GOOGLE_CLIENT_ID: "",
        GOOGLE_CLIENT_SECRET: "",
      },
    })),
  ],
});
