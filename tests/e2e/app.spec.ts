import { test, expect } from '@playwright/test'

test('アプリを開くとツール名の見出しが表示される', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Master of Epic キー設定管理')
})
