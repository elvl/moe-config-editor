import { test, expect, type Page } from '@playwright/test'
import { TEXT } from '../../src/text/text'

// ほかのテストは案内を読んだ状態で始まる(playwright.config.ts)。ここだけ、初めて開いた状態にする
test.use({ storageState: { cookies: [], origins: [] } })

function welcome(page: Page) {
  return page.getByRole('dialog', { name: TEXT.welcomeDialog.label })
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('初めて開くと案内を出し、閉じるまでは開き直しても出す', async ({ page }) => {
  await expect(welcome(page)).toContainText(TEXT.welcomeDialog.start)
  await expect(welcome(page)).toContainText(TEXT.welcomeDialog.mouseProfile)
  await page.reload()
  await expect(welcome(page)).toBeVisible()
})

test('「わかった」で閉じると、開き直しても出さない', async ({ page }) => {
  await welcome(page).getByRole('button', { name: TEXT.welcomeDialog.close }).click()
  await expect(welcome(page)).toBeHidden()
  await page.reload()
  await expect(page.getByRole('button', { name: TEXT.loadDialog.open })).toBeVisible()
  await expect(welcome(page)).toBeHidden()
})

test('Esc で閉じても、開き直したときに出さない', async ({ page }) => {
  await expect(welcome(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(welcome(page)).toBeHidden()
  await page.reload()
  await expect(page.getByRole('button', { name: TEXT.loadDialog.open })).toBeVisible()
  await expect(welcome(page)).toBeHidden()
})
