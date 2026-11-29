import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/browser",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: "http://127.0.0.1:3100",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    httpCredentials: process.env.STAGING_ACCESS_USERNAME && process.env.STAGING_ACCESS_PASSWORD ? {
      username: process.env.STAGING_ACCESS_USERNAME,
      password: process.env.STAGING_ACCESS_PASSWORD,
    } : undefined,
  },
  projects: [
    { name: "desktop-chromium", testIgnore: /public-preview\.spec\.ts/, use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 1000 } } },
    { name: "desktop-webkit", testIgnore: /public-preview\.spec\.ts/, grep: /@hero/, use: { ...devices["Desktop Safari"], viewport: { width: 1440, height: 1000 } } },
    { name: "desktop-firefox", testIgnore: /public-preview\.spec\.ts/, grep: /@icons/, use: { ...devices["Desktop Firefox"], viewport: { width: 1440, height: 1000 } } },
    { name: "mobile-chromium", testIgnore: /public-preview\.spec\.ts/, grep: /@mobile/, use: { ...devices["iPhone 13"], browserName: "chromium", viewport: { width: 390, height: 844 } } },
    ...(process.env.STAGING_PUBLIC_PREVIEW_ENABLED === "true" ? [{
      name: "public-preview-chromium",
      testMatch: /public-preview\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 1000 }, httpCredentials: undefined },
    }, {
      name: "public-preview-webkit",
      testMatch: /public-preview\.spec\.ts/,
      use: { ...devices["iPhone 13"], browserName: "webkit" as const, viewport: { width: 390, height: 844 }, httpCredentials: undefined },
    }] : []),
  ],
  webServer: {
    command: "npm run start",
    url: "http://127.0.0.1:3100/health/ready",
    timeout: 120_000,
    reuseExistingServer: false,
    stdout: "pipe",
    stderr: "pipe",
  },
});
