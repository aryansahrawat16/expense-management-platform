import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { configureAxe } from 'vitest-axe'
import App from '../App'

// jsdom has no layout or canvas, so contrast is left to the Playwright tests in a real browser
export const axe = configureAxe({
  runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
  rules: { 'color-contrast': { enabled: false } },
})

export function renderApp(route: string, { loggedIn = true } = {}) {
  if (loggedIn) localStorage.setItem('token', 'test-token')
  const user = userEvent.setup()
  const utils = render(
    <MemoryRouter initialEntries={[route]}>
      <App />
    </MemoryRouter>,
  )
  return { user, ...utils }
}
