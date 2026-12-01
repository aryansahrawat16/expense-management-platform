import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import * as featuresApi from '../api/features'
import { forecast, trends } from '../test/fixtures'
import { renderApp } from '../test/render'
import TrendsPanel from './TrendsPanel'

describe('forecast card', () => {
  it('shows the forecast with the month it is for', () => {
    render(<TrendsPanel trends={trends} forecast={forecast} />)
    expect(screen.getByText('Forecast for December')).toBeInTheDocument()
    expect(screen.getByText('$1,879.56')).toBeInTheDocument()
  })

  it('is hidden when there is not enough history', () => {
    render(<TrendsPanel trends={trends} forecast={{ month: '2026-12', predicted_total: null }} />)
    expect(screen.queryByText(/Forecast for/)).not.toBeInTheDocument()
  })

  it('is hidden if the forecast request fails', async () => {
    vi.mocked(featuresApi.getForecast).mockRejectedValue(new Error('server down'))
    renderApp('/dashboard')
    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    expect(screen.queryByText(/Forecast for/)).not.toBeInTheDocument()
  })

  it('appears on the dashboard', async () => {
    renderApp('/dashboard')
    expect(await screen.findByText('Forecast for December')).toBeInTheDocument()
  })
})

describe('trend chart alternative', () => {
  it('summarizes the chart for screen readers', () => {
    render(<TrendsPanel trends={trends} forecast={null} />)
    expect(screen.getByRole('img', { name: /from \$1,501\.00 in July 2026 to \$502\.00 in December 2026/ }))
      .toHaveAccessibleName(/Highest was August 2026 at \$3,301\.00/)
  })

  it('opens the numbers as a table from the keyboard', async () => {
    const user = userEvent.setup()
    render(<TrendsPanel trends={trends} forecast={null} />)
    const toggle = screen.getByRole('button', { name: 'Show as table' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()

    toggle.focus()
    await user.keyboard('{Enter}')
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const table = screen.getByRole('table', { name: 'Monthly spending' })
    expect(table).toHaveTextContent('August 2026$3,301.00')
    expect(screen.getAllByRole('rowheader')).toHaveLength(6)
  })
})
