import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import * as featuresApi from '../api/features'
import { budgets } from '../test/fixtures'
import { renderApp } from '../test/render'
import BudgetBars from './BudgetBars'

describe('budget states', () => {
  it('gives each state a text label, not just a color', () => {
    render(<BudgetBars budgets={budgets} />)
    const items = screen.getAllByRole('listitem')
    expect(within(items[0]).getByText('Over budget')).toBeInTheDocument()
    expect(within(items[1]).getByText('Close to limit')).toBeInTheDocument()
    expect(within(items[2]).getByText('On track')).toBeInTheDocument()
  })

  it('describes each bar to screen readers and keeps the value in range', () => {
    render(<BudgetBars budgets={budgets} />)
    const over = screen.getByRole('progressbar', { name: 'Entertainment budget' })
    expect(over).toHaveAttribute('aria-valuetext', '150% used, over budget')
    expect(over).toHaveAttribute('aria-valuenow', '100')

    const close = screen.getByRole('progressbar', { name: 'Food & Dining budget' })
    expect(close).toHaveAttribute('aria-valuetext', '91.6% used, close to limit')
    expect(close).toHaveAttribute('aria-valuenow', '91.6')
  })

  it('stripes only the over-budget bar', () => {
    render(<BudgetBars budgets={budgets} />)
    const fill = (name: string) => screen.getByRole('progressbar', { name }).firstElementChild as HTMLElement
    expect(fill('Entertainment budget').style.backgroundImage).toContain('repeating-linear-gradient')
    expect(fill('Food & Dining budget').style.backgroundImage).toBe('')
  })

  it('shows the dashboard alert for warning and over budgets in a live region', async () => {
    renderApp('/dashboard')
    const alert = await screen.findByText('Budget alert')
    const region = alert.closest('[aria-live="polite"]')
    expect(region).toHaveTextContent('Entertainment is over by $30.00')
    expect(region).toHaveTextContent('Food & Dining is at 91.6%')
    expect(region).not.toHaveTextContent('Transportation')
  })

  it('shows no alert when every budget is on track', async () => {
    vi.mocked(featuresApi.getBudgets).mockResolvedValue([budgets[2]])
    renderApp('/dashboard')
    await screen.findByRole('heading', { level: 1, name: 'Dashboard' })
    expect(screen.queryByText('Budget alert')).not.toBeInTheDocument()
  })

  it('names the delete button after its budget', async () => {
    const { user } = renderApp('/budgets')
    await user.click(await screen.findByRole('button', { name: 'Remove Entertainment budget' }))
    expect(featuresApi.deleteBudget).toHaveBeenCalledWith(1)
  })
})
