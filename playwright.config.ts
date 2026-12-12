import { defineConfig } from "@playwright/test";

// Run against a deployed copy with BASE_URL=https://... npx playwright test
const baseURL = process.env.BASE_URL ?? "http://127.0.0.1:4173";

export default defineConfig({
  testDir: "tests",
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL,
    // Uses the installed Google Chrome. In CI, "chrome" ships with ubuntu-latest.
    channel: process.env.PW_CHANNEL ?? "chrome",
    launchOptions: {
      args: [
        "--no-sandbox",
        // A synthetic microphone so the "record Daddy's voice" flow can be tested.
        "--use-fake-device-for-media-stream",
        "--use-fake-ui-for-media-stream",
      ],
    },
    permissions: ["microphone"],
  },
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: "npm run build && npx vite preview --host 127.0.0.1 --port 4173",
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
