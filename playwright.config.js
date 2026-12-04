const { defineConfig } = require("@playwright/test");
const path = require("node:path");

const rootDirectory = __dirname;
const databasePath = path.join(rootDirectory, "tests", "finanzapp-e2e.db");

module.exports = defineConfig({
  testDir: "./tests/e2e",
  testMatch: "*.e2e.js",
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:4173",
    browserName: "chromium",
    headless: true
  },
  webServer: {
    command: "node src/index.js",
    cwd: rootDirectory,
    url: "http://127.0.0.1:4173/health",
    reuseExistingServer: false,
    timeout: 30_000,
    env: {
      PORT: "4173",
      DATABASE_PATH: databasePath,
      NODE_ENV: "test"
    }
  }
});
