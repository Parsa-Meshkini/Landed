import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'

test('a newcomer saves progress and shares a report with a signed-out landlord', async ({ page, browser }) => {
  const name = 'Alex Example'
  const password = randomUUID()
  const nav = page.locator('aside nav')
  const submit = page.locator('button[type="submit"]')

  await test.step('Sign up and activate the seeded Campus Pass', async () => {
    await page.goto('/signup')
    await page.locator('#signup-name').fill(name)
    await page.locator('#signup-email').fill(`newcomer-${randomUUID()}@example.com`)
    await page.locator('#signup-password').fill(password)
    await page.locator('#signup-password-confirm').fill(password)
    await submit.click()

    await page.locator('input[name="locale"][value="en"]').check()
    await submit.click()
    await page.locator('input[name="status"][value="international_student"]').check()
    await submit.click()
    await page.locator('input[name="arrival"][value="week_1"]').check()
    await page.locator('#onboarding-city').fill('Toronto')
    await submit.click()
    await page.locator('#onboarding-code').fill('TMU-9RHT-B3WN')
    await submit.click()
    await expect(page).toHaveURL(/\/dashboard$/)
  })

  await test.step('Complete a checklist item and restore it after reload', async () => {
    await nav.locator('a[href="/checklist"]').click()
    const item = page.getByRole('checkbox').first()
    await expect(item).not.toBeChecked()
    const saved = page.waitForResponse(response =>
      response.request().method() === 'PATCH' && response.url().includes('/api/v1/checklist/'),
    )
    await item.click()
    expect((await saved).ok()).toBe(true)
    await expect(item).toBeChecked()
    const id = await item.getAttribute('id')
    expect(id).toBeTruthy()
    await page.reload()
    await expect(page.locator(`#${id}`)).toBeChecked()
  })

  await test.step('Save a French decimal amount and check the persisted cents', async () => {
    await nav.locator('a[href="/budget"]').click()
    await page.getByRole('combobox', { name: 'Language' }).selectOption('fr')
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
    await page.getByLabel('Montant (CAD)').fill('125,50')
    await page.locator('#budget-label').fill('Loyer de janvier')
    await page.getByRole('button', { name: 'Ajouter', exact: true }).click()
    const entry = page.getByRole('row').filter({ hasText: 'Loyer de janvier' })
    await expect(entry).toContainText('125,50')
    await page.reload()
    await expect(entry).toContainText('125,50')
  })

  await test.step('Verify the generated report in a separate browser session', async () => {
    await nav.locator('a[href="/reports"]').click()
    await expect(page.getByTestId('reports-empty')).toBeVisible()
    await submit.click()
    const report = page.getByTestId('report-card')
    await expect(report.getByTestId('report-status')).toHaveAttribute('data-status', 'ACTIVE')
    const link = await report.locator('a[href*="/verify/"]').getAttribute('href')
    expect(link).toBeTruthy()
    const landlord = await browser.newPage()
    try {
      await landlord.goto(link!)
      await expect(landlord.getByTestId('verify-valid')).toBeVisible()
      await expect(landlord.getByRole('heading', { name })).toBeVisible()
    } finally {
      await landlord.close()
    }
  })
})
