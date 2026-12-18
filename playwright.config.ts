import { defineConfig, devices } from "@playwright/test";

// Local: tests run against a production build (next build && next start) with
// DEMO_LLM_URL unset, so the shared model is off and no job is ever queued; the
// rules planner and templates answer. Live: the shared model may answer, so
// assertions on AI text are agnostic about who wrote it.
// BASE_URL=https://upwork-demo-w1261-m-proptech-ai.vercel.app npx playwright test
const live = process.env.BASE_URL;
const PORT = 3162;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: live ? 120_000 : 45_000,
  fullyParallel: true,
  workers: live ? 2 : undefined,
  retries: live ? 1 : 0,
  reporter: [["list"]],
  use: { baseURL: live ?? `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } }, grepInvert: /@mobile-only/ },
    { name: "mobile", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } }, grep: /@mobile/ },
  ],
  webServer: live
    ? undefined
    : {
        command: `npx next build && npx next start -p ${PORT}`,
        url: `http://localhost:${PORT}`,
        timeout: 240_000,
        reuseExistingServer: false,
        env: { DEMO_LLM_URL: "", DEMO_HANDLE_SECRET: "" },
      },
});
