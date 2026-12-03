import { defineConfig } from "@playwright/test";

// End-to-end tests run against the built app and a temporary record folder.
// Each test file starts its own server through tests/e2e/fixtures.ts.
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  use: { trace: "off", viewport: { width: 1440, height: 900 } },
});
