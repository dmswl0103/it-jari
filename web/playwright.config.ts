// 화면 E2E — 로컬 도커 전체 스택(./deploy/scripts/start.sh local + seed)에 붙어서 돌려요.
//   npm run e2e                       (기본 http://127.0.0.1:8088/it_jari/)
//   E2E_URL=http://localhost:5173/it_jari/ npm run e2e    (npm run dev 로 띄운 경우)
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  outputDir: process.env.E2E_OUT ?? 'test-results',
  use: {
    baseURL: process.env.E2E_URL ?? 'http://127.0.0.1:8088/it_jari/',
    ...devices['iPhone 13'],
    browserName: 'chromium',
    locale: 'ko-KR',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
});
