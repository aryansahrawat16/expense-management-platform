import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import * as expensesApi from '../api/expenses'
import { expenses } from '../test/fixtures'
import { renderApp } from '../test/render'

describe('expense list paging', () => {
  it('shows the totals for the whole list, not just the loaded page', async () => {
    vi.mocked(expensesApi.getExpenses).mockResolvedValue({ items: expenses.slice(0, 2), total: 120, totalAmount: 4567.89 })
    renderApp('/expenses')
    const table = await screen.findByRole('table')
    expect(within(table).getByText('120 expenses')).toBeInTheDocument()
    expect(within(table).getByText('$4567.89')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show more (118 more)' })).toBeInTheDocument()
  })

  it('loads the next page and announces it', async () => {
    vi.mocked(expensesApi.getExpenses)
      .mockResolvedValueOnce({ items: expenses.slice(0, 2), total: 3, totalAmount: 1330 })
      .mockResolvedValueOnce({ items: expenses.slice(2), total: 3, totalAmount: 1330 })
    const { user } = renderApp('/expenses')
    await user.click(await screen.findByRole('button', { name: 'Show more (1 more)' }))

    expect(expensesApi.getExpenses).toHaveBeenLastCalledWith({}, 2)
    expect(await screen.findByRole('link', { name: 'Edit Rent' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Show more/ })).not.toBeInTheDocument()
    expect(screen.getByText('Showing 3 of 3 expenses')).toBeInTheDocument()
  })

  it('has no Show more button when everything fits on one page', async () => {
    renderApp('/expenses')
    await screen.findByRole('table')
    expect(screen.queryByRole('button', { name: /Show more/ })).not.toBeInTheDocument()
  })
})
