import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:32117";

export default defineConfig({
  testDir: "./tests",
  use: { baseURL, channel: process.env.APORIA_PLAYWRIGHT_EDGE === "1" ? "msedge" : undefined },
  webServer: {
    command: "node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 32117",
    url: baseURL,
  },
});
