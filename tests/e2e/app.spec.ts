import { test, expect } from '@playwright/test'
import { TEXT } from '../../src/text/text'

test('アプリを開くとツール名の見出しが表示される', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(TEXT.app.title)
})

test('タイトルを押すと、リポジトリを別のタブで開く', async ({ page, context }) => {
  // 外のサイトにはつながず、開こうとした先だけを確かめる
  await context.route('https://github.com/**', (route) => route.fulfill({ body: '' }))
  await page.goto('/')
  const opened = page.waitForEvent('popup')
  await page.getByRole('link', { name: TEXT.app.title }).click()
  await expect(await opened).toHaveURL('https://github.com/elvl/moe-config-editor')
})
