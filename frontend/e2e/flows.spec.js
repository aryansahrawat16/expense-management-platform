import { expect, test } from '@playwright/test'
import { expectAccessible, newUser, signedInUser, today } from './helpers'

test('register and add an expense using only the keyboard', async ({ page }) => {
  const user = newUser()
  await page.goto('/register')
  await expectAccessible(page)

  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Full Name')).toBeFocused()
  await page.keyboard.type(user.name)
  await page.keyboard.press('Tab')
  await page.keyboard.type(user.email)
  await page.keyboard.press('Tab')
  await page.keyboard.type(user.password)
  await page.keyboard.press('Enter')

  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible()
  await expect(page).toHaveTitle('Dashboard | Expense Management Platform')
  await expectAccessible(page)

  // first Tab on a signed-in page reaches the skip link
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip to main content' })
  await expect(skip).toBeFocused()
  await expect(skip).toBeVisible()

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Add Expense' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Add Expense' })).toBeFocused()

  await page.getByLabel('Title').focus()
  await page.keyboard.type('Textbook')
  await page.keyboard.press('Tab')
  await page.keyboard.type('129.99')
  await page.getByLabel('Category').selectOption('Education')
  await page.getByLabel('Title').focus()
  await page.keyboard.press('Enter')

  await expect(page.getByRole('heading', { level: 1, name: 'Expenses' })).toBeFocused()
  await expect(page.getByRole('row', { name: /Textbook/ })).toContainText('$129.99')
  await expect(page.getByRole('link', { name: 'Edit Textbook' })).toBeVisible()
  await expectAccessible(page)
})

test('going over a budget shows a labelled alert', async ({ page, request }) => {
  const { api } = await signedInUser(page, request)
  await api('POST', '/expenses/', { title: 'Concert', amount: 90, category: 'Entertainment', date: today() })
  await api('POST', '/expenses/', { title: 'Groceries', amount: 412, category: 'Food & Dining', date: today() })
  await api('PUT', '/budgets/', { category: 'Entertainment', monthly_limit: 60 })
  await api('PUT', '/budgets/', { category: 'Food & Dining', monthly_limit: 450 })

  await page.goto('/dashboard')
  const alert = page.getByText('Budget alert').locator('..')
  await expect(alert).toContainText('Entertainment is over by $30.00')
  await expect(alert).toContainText('Food & Dining is at 91.6%')
  await expectAccessible(page)

  await page.goto('/budgets')
  await expect(page.getByRole('progressbar', { name: 'Entertainment budget' })).toHaveAttribute('aria-valuetext', '150% used, over budget')
  await expect(page.getByRole('progressbar', { name: 'Food & Dining budget' })).toHaveAttribute('aria-valuetext', /close to limit/)
  await expectAccessible(page)
})

test('import a bank CSV through the review screen', async ({ page, request }) => {
  const { api } = await signedInUser(page, request)
  await api('POST', '/expenses/', { title: 'Starbucks', amount: 6.45, category: 'Food & Dining', date: '2026-11-03' })

  await page.goto('/import')
  await expectAccessible(page)
  const csv = 'Date,Description,Amount\n2026-11-03,STARBUCKS,-6.45\n2026-11-04,AMAZON.CA ORDER,-34.99\n2026-11-05,PAYROLL,900\n'
  await page.getByLabel(/Choose a CSV file/).setInputFiles({ name: 'bank.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) })

  await expect(page.getByRole('status').filter({ hasText: 'transactions found' })).toContainText('2 transactions found, 1 skipped')
  await expect(page.getByRole('checkbox', { name: 'Include Starbucks' })).not.toBeChecked()
  await expectAccessible(page)

  await page.getByRole('button', { name: 'Import 1 expense ($34.99)' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Expenses' })).toBeVisible()
  await expect(page.getByRole('row', { name: /Amazon\.Ca Order/ })).toContainText('Shopping')
  await expect(page.getByRole('row', { name: /Starbucks/ })).toHaveCount(1)
})

test('the trend chart has a summary and a data table', async ({ page, request }) => {
  const { api } = await signedInUser(page, request)
  await api('POST', '/expenses/', { title: 'Rent', amount: 900, category: 'Housing', date: today(-1) })
  await api('POST', '/expenses/', { title: 'Rent', amount: 950, category: 'Housing', date: today() })

  await page.goto('/dashboard')
  await expect(page.getByRole('img', { name: /Line chart of monthly spending/ })).toBeVisible()
  const toggle = page.locator('figure button[aria-controls]')
  await expect(toggle).toHaveText('Show as table')
  await toggle.focus()
  await page.keyboard.press('Enter')
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect(toggle).toHaveText('Hide table')
  await expect(page.getByRole('table', { name: 'Monthly spending' })).toContainText('$950.00')
  await expectAccessible(page)
})

test('pages reflow at 320px wide (400% zoom)', async ({ page, request }) => {
  await signedInUser(page, request)
  await page.setViewportSize({ width: 320, height: 800 })
  for (const path of ['/dashboard', '/expenses', '/add', '/budgets', '/recurring', '/import']) {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    const width = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(width, `${path} scrolls sideways`).toBeLessThanOrEqual(320)
  }

  const menu = page.getByRole('button', { name: 'Menu' })
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  await menu.click()
  await page.getByRole('link', { name: 'Budgets' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Budgets' })).toBeVisible()
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  await expectAccessible(page)
})
