import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import * as expensesApi from '../api/expenses'
import { renderApp } from '../test/render'

describe('adding an expense', () => {
  it('saves the form and goes to the expense list', async () => {
    const { user } = renderApp('/add')

    await user.type(await screen.findByLabelText('Title'), 'Lunch with team')
    await user.type(screen.getByLabelText('Amount ($)'), '18.75')
    await user.clear(screen.getByLabelText('Date'))
    await user.type(screen.getByLabelText('Date'), '2026-11-28')
    await user.selectOptions(screen.getByLabelText('Category'), 'Food & Dining')
    await user.type(screen.getByLabelText(/Notes/), 'Thai place')
    await user.click(screen.getByRole('button', { name: 'Add Expense' }))

    expect(expensesApi.createExpense).toHaveBeenCalledWith({
      title: 'Lunch with team', amount: 18.75, date: '2026-11-28', category: 'Food & Dining', notes: 'Thai place',
    })
    expect(await screen.findByRole('heading', { level: 1, name: 'Expenses' })).toBeInTheDocument()
  })

  it('announces a server error without leaving the page', async () => {
    vi.mocked(expensesApi.createExpense).mockRejectedValue({ response: { data: { detail: [{ msg: 'Amount is too large' }] } } })
    const { user } = renderApp('/add')

    await user.type(await screen.findByLabelText('Title'), 'Car')
    await user.type(screen.getByLabelText('Amount ($)'), '9999999')
    await user.click(screen.getByRole('button', { name: 'Add Expense' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Amount is too large')
    expect(screen.getByRole('heading', { level: 1, name: 'Add Expense' })).toBeInTheDocument()
  })

  it('sets the page title', async () => {
    renderApp('/add')
    await screen.findByLabelText('Title')
    expect(document.title).toBe('Add expense | Expense Management Platform')
  })
})
