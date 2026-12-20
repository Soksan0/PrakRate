import { defineConfig } from '@playwright/test'

// Tests run against a production build served by `vite preview`: no hot-reload socket, so a
// console error here is a real error. Data comes from e2e/fixtures (frozen), never the live site.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:4173',
    reducedMotion: 'reduce',
    locale: 'en-GB',
    timezoneId: 'Asia/Phnom_Penh',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [
    { name: 'desktop-1440', use: { browserName: 'chromium', viewport: { width: 1440, height: 900 } } },
    { name: 'tablet-768', use: { browserName: 'chromium', viewport: { width: 768, height: 1024 }, hasTouch: true } },
    { name: 'mobile-375', use: { browserName: 'chromium', viewport: { width: 375, height: 812 }, hasTouch: true, deviceScaleFactor: 2 } },
  ],
})
