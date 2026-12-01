import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { axe, renderApp } from './test/render'

const pages: [string, string, boolean, string][] = [
  ['Login', '/login', false, 'Expense Management Platform'],
  ['Register', '/register', false, 'Create Account'],
  ['Dashboard', '/dashboard', true, 'Dashboard'],
  ['Expenses', '/expenses', true, 'Expenses'],
  ['Add expense', '/add', true, 'Add Expense'],
  ['Edit expense', '/edit/3', true, 'Edit Expense'],
  ['Budgets', '/budgets', true, 'Budgets'],
  ['Recurring', '/recurring', true, 'Recurring Expenses'],
  ['Import', '/import', true, 'Import Bank Statement'],
]

describe('no WCAG 2.2 A/AA violations', () => {
  it.each(pages)('%s', async (_, route, loggedIn, heading) => {
    const { container } = renderApp(route, { loggedIn })
    await screen.findByRole('heading', { level: 1, name: heading })
    expect(await axe(container)).toHaveNoViolations()
  })

  it('Import review', async () => {
    const { user, container } = renderApp('/import')
    await user.upload(await screen.findByLabelText(/Choose a CSV file/), new File(['x'], 'bank.csv', { type: 'text/csv' }))
    await screen.findByRole('table')
    expect(await axe(container)).toHaveNoViolations()
  })

  it('Dashboard with the trend table open', async () => {
    const { user, container } = renderApp('/dashboard')
    await user.click(await screen.findByRole('button', { name: 'Show as table' }))
    expect(await axe(container)).toHaveNoViolations()
  })

  it('every page has a single main landmark and a level 1 heading', async () => {
    for (const [, route, loggedIn, heading] of pages) {
      const { unmount } = renderApp(route, { loggedIn })
      await screen.findByRole('heading', { level: 1, name: heading })
      expect(screen.getAllByRole('main')).toHaveLength(1)
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
      unmount()
      localStorage.clear()
    }
  })
})
