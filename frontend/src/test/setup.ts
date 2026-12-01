import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, expect, vi } from 'vitest'
import * as axeMatchers from 'vitest-axe/matchers'
import * as authApi from '../api/auth'
import * as expensesApi from '../api/expenses'
import * as featuresApi from '../api/features'
import * as data from './fixtures'

expect.extend(axeMatchers)

// every test talks to these fakes instead of the real backend
vi.mock('../api/auth', () => ({ login: vi.fn(), register: vi.fn(), getMe: vi.fn(), logout: vi.fn() }))
vi.mock('../api/expenses', () => ({
  getDashboard: vi.fn(), getExpenses: vi.fn(), getExpense: vi.fn(), createExpense: vi.fn(),
  updateExpense: vi.fn(), deleteExpense: vi.fn(), exportCSV: vi.fn(),
}))
vi.mock('../api/features', () => ({
  getBudgets: vi.fn(), saveBudget: vi.fn(), deleteBudget: vi.fn(), getTrends: vi.fn(), getForecast: vi.fn(),
  getRecurring: vi.fn(), createRecurring: vi.fn(), updateRecurring: vi.fn(), deleteRecurring: vi.fn(),
  previewImport: vi.fn(), commitImport: vi.fn(), receiptsEnabled: vi.fn(), scanReceipt: vi.fn(),
}))

globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  vi.spyOn(console, 'warn').mockImplementation(() => {}) // recharts warns about 0px charts in jsdom

  vi.mocked(authApi.getMe).mockResolvedValue(data.user)
  vi.mocked(authApi.login).mockResolvedValue({ access_token: 'test-token', token_type: 'bearer' })
  vi.mocked(authApi.register).mockResolvedValue(data.user)
  vi.mocked(expensesApi.getDashboard).mockResolvedValue(data.dashboard)
  vi.mocked(expensesApi.getExpenses).mockResolvedValue({ items: data.expenses, total: data.expenses.length, totalAmount: 1330 })
  vi.mocked(expensesApi.getExpense).mockResolvedValue(data.expenses[0])
  vi.mocked(expensesApi.createExpense).mockImplementation(async (body) => ({
    ...body, id: 99, notes: body.notes ?? '', owner_id: 1, created_at: '2026-12-01T00:00:00Z',
  }))
  vi.mocked(expensesApi.deleteExpense).mockResolvedValue(undefined)
  vi.mocked(featuresApi.getBudgets).mockResolvedValue(data.budgets)
  vi.mocked(featuresApi.getTrends).mockResolvedValue(data.trends)
  vi.mocked(featuresApi.getForecast).mockResolvedValue(data.forecast)
  vi.mocked(featuresApi.getRecurring).mockResolvedValue(data.recurring)
  vi.mocked(featuresApi.previewImport).mockResolvedValue(data.importPreview)
  vi.mocked(featuresApi.commitImport).mockImplementation(async (rows) => ({ created: rows.length }))
  vi.mocked(featuresApi.receiptsEnabled).mockResolvedValue(false)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
