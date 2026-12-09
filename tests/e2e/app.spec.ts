import { test, expect } from '@playwright/test'
import { TEXT } from '../../src/text/text'

test('アプリを開くとツール名の見出しが表示される', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(TEXT.app.title)
})
