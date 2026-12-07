import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./test",
  // The unit tests are node:test files; only the browser spec belongs here.
  testMatch: /.*\.spec\.ts/,
  timeout: 30_000,
});
