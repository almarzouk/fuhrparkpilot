import { defineConfig, devices } from "@playwright/test";

// The API and the web app are started here unless they already run (local dev).
// CI migrates and seeds a fresh database first (see .github/workflows/ci.yml).
const CI = !!process.env.CI;

export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: CI ? 1 : 0,
  reporter: CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://localhost:3860",
    locale: "de-DE",
    timezoneId: "Europe/Berlin",
    trace: "off",
    launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : undefined,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      // PHP's own server instead of `artisan serve`: since Laravel 13.49 that one leaves its workers
      // running when it is stopped, and Playwright then waits for them forever.
      command: "php -S 127.0.0.1:8860 ../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php",
      cwd: "../api/public",
      stderr: "ignore", // it logs every request there
      url: "http://localhost:8860/api/health",
      reuseExistingServer: !CI,
      timeout: 60_000,
    },
    {
      command: "npx next start -p 3860",
      url: "http://localhost:3860",
      reuseExistingServer: !CI,
      timeout: 120_000,
    },
  ],
});
