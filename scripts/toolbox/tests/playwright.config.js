const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  webServer: {
    stderr: "ignore",
    command: "python3 -m http.server 8431 --bind 127.0.0.1 --directory ../../../public",
    url: "http://127.0.0.1:8431/tools/",
  },
  use: {
    launchOptions: { timeout: 30000 },
    actionTimeout: 8000,
    baseURL: "http://127.0.0.1:8431/tools/",
  },
  projects: ["chromium", "firefox", "webkit"].map((browserName) => ({
    name: browserName,
    use: { browserName },
  })),
  workers: 2,
});
