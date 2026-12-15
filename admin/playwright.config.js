import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  use: {
    baseURL: process.env.ADMIN_URL || "http://127.0.0.1:5173/admin/",
    headless: true,
    ignoreHTTPSErrors: true,
    launchOptions: process.env.PW_EXECUTABLE_PATH
      ? { executablePath: process.env.PW_EXECUTABLE_PATH }
      : {},
  },
  reporter: "list",
});
