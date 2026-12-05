import { defineConfig, devices } from '@playwright/test';

const PORT = 5173;

// Röktest mot det byggda bygget (#94). Kör `npm run build` först.
// PLAYWRIGHT_CHROMIUM_PATH pekar på en redan installerad Chromium, om det behövs lokalt.
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH;

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}/`,
    trace: 'off',
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run preview',
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: false,
  },
});
