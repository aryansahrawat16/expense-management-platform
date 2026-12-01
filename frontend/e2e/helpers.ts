import AxeBuilder from '@axe-core/playwright'
import { expect, type APIRequestContext, type Page } from '@playwright/test'

export const API = 'http://localhost:8001'
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

export async function expectAccessible(page: Page) {
  await page.waitForLoadState('networkidle')
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze()
  const summary = violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)
  expect(summary).toEqual([])
}

export function today(offsetMonths = 0) {
  const d = new Date()
  const m = new Date(d.getFullYear(), d.getMonth() + offsetMonths, Math.min(d.getDate(), 28))
  return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(m.getDate()).padStart(2, '0')}`
}

export function newUser() {
  const id = `${Date.now()}${Math.floor(Math.random() * 1000)}`
  return { name: `E2E ${id}`, email: `e2e-${id}@example.com`, password: 'e2e-pass-123' }
}

// creates a user through the API and signs the browser in, so tests can start on any page
export async function signedInUser(page: Page, request: APIRequestContext) {
  const user = newUser()
  await request.post(`${API}/auth/register`, { data: user })
  const res = await request.post(`${API}/auth/login`, { form: { username: user.email, password: user.password } })
  const { access_token: token } = await res.json()
  await page.addInitScript((t: string) => localStorage.setItem('token', t), token as string)
  const api = (method: string, path: string, data?: unknown) =>
    request.fetch(`${API}${path}`, { method, data, headers: { Authorization: `Bearer ${token}` } })
  return { user, api }
}
