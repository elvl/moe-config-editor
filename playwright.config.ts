import process from 'node:process'
import { defineConfig, devices } from '@playwright/test'
import { STORAGE_KEYS } from './src/io/preference-storage'

const baseURL = process.env.CI ? 'http://localhost:4173' : 'http://localhost:5173'

// 利用者のブラウザは Chromium 系だけなので(D-003)、テストも Chromium だけで行う
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30 * 1000,
  expect: {
    timeout: 5000,
  },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  // 失敗時にレポートのサーバーが立ち上がると、検証コマンドが終わらなくなるので開かない
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    // 初めて開いた人への案内(D-055)が画面を覆って操作できないので、読んだ状態から始める。案内そのものは welcome.spec.ts で確かめる
    storageState: {
      cookies: [],
      origins: [{ origin: baseURL, localStorage: [{ name: STORAGE_KEYS.welcome, value: 'read' }] }],
    },
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // 画面を出さずに動かすとき、Playwright はスクロールバーを隠す。
        // スクロールバーの操作を確かめるテストがあるので、普段の Chrome と同じく出させる
        launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] },
      },
    },
  ],
  webServer: {
    // 手元では起動の速い開発サーバー、CI ではビルド結果に近いプレビューサーバーを使う
    command: process.env.CI ? 'npm run preview' : 'npm run dev',
    port: process.env.CI ? 4173 : 5173,
    reuseExistingServer: !process.env.CI,
  },
})
