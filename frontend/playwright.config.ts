import { defineConfig } from "@playwright/test";

const FRONTEND_PORT = 5180;
const BACKEND_PORT = 3100;
const frontendUrl = `http://localhost:${FRONTEND_PORT}`;
const backendUrl = `http://127.0.0.1:${BACKEND_PORT}`;

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  // Один backend с общим in-memory хранилищем: файлы не должны идти параллельно.
  workers: 1,
  use: {
    baseURL: frontendUrl,
    timezoneId: "Europe/Moscow",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "pnpm exec tsx src/server.ts",
      cwd: "../backend",
      url: `${backendUrl}/health`,
      env: { PORT: String(BACKEND_PORT) },
      reuseExistingServer: false,
    },
    {
      command: `pnpm exec vite --port ${FRONTEND_PORT} --strictPort`,
      url: frontendUrl,
      env: { BACKEND_URL: backendUrl },
      reuseExistingServer: false,
    },
  ],
});
