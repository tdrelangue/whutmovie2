import { defineConfig } from "@playwright/test";

// One browser test of the hidden game: a laptop and two phones in one
// browser, linked by the no-Ably test mode (no network, nothing billed).
// It starts its own dev server on port 3100 with its own build folder.
const PORT = 3100;

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: "chrome",
    trace: "retain-on-failure",
  },
  webServer: {
    command: `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}/post-credits`,
    timeout: 180_000,
    reuseExistingServer: false,
    env: { NEXT_DIST_DIR: ".next-e2e", ABLY_API_KEY: "" },
  },
});
