import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:13297";
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  use: { baseURL, channel: process.env.PW_CHANNEL || undefined, trace: "retain-on-failure" },
  webServer: {
    command:
      "node --require ./tests/provider-fixture.cjs scripts/next.mjs start --hostname 127.0.0.1 --port 13297",
    url: baseURL + "/study/",
    env: {
      TB_DISABLE_SYNC: "0",
      TB_DISABLE_AI: "0",
      TB_DISABLE_SCAN: "0",
      TB_DATA_DIR: ".tb-data/test",
      SUPABASE_URL: "",
      TB_VAULT_KEY: "",
      DEEPSEEK_API_KEY: "",
      THINKBRIDGE_TUTOR_API_KEY: "",
      NEXT_TELEMETRY_DISABLED: "1",
    },
    reuseExistingServer: false,
  },
});
