import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

export default defineConfig({
  ...base,
  testDir: "tests/next",
  use: { baseURL: "http://127.0.0.1:47621" },
  webServer: {
    command: "npm run example && npm --prefix examples/next run start -- -p 47621 -H 127.0.0.1",
    url: "http://127.0.0.1:47621",
    timeout: 300_000,
  },
});
