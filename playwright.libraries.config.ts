import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

export default defineConfig({
  ...base,
  testDir: "tests/libraries",
  use: { baseURL: "http://127.0.0.1:47622" },
  webServer: {
    command: "npx vite --config tests/libraries/app/vite.config.ts",
    url: "http://127.0.0.1:47622",
    reuseExistingServer: true,
  },
});
