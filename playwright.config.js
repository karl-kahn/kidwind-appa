// pattern: imperative-shell
const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: ".",
  testMatch: "*.test.js",
  timeout: 120_000,
  use: {
    baseURL: "http://localhost:3848",
  },
  webServer: {
    command: "node index.js",
    port: 3848,
    reuseExistingServer: true,
    timeout: 10_000,
  },
});
