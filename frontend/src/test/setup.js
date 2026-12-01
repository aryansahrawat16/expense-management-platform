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

  authApi.getMe.mockResolvedValue(data.user)
  authApi.login.mockResolvedValue({ access_token: 'test-token' })
  authApi.register.mockResolvedValue(data.user)
  expensesApi.getDashboard.mockResolvedValue(data.dashboard)
  expensesApi.getExpenses.mockResolvedValue(data.expenses)
  expensesApi.getExpense.mockResolvedValue(data.expenses[0])
  expensesApi.createExpense.mockImplementation(async (body) => ({ id: 99, ...body }))
  expensesApi.deleteExpense.mockResolvedValue(undefined)
  featuresApi.getBudgets.mockResolvedValue(data.budgets)
  featuresApi.getTrends.mockResolvedValue(data.trends)
  featuresApi.getForecast.mockResolvedValue(data.forecast)
  featuresApi.getRecurring.mockResolvedValue(data.recurring)
  featuresApi.previewImport.mockResolvedValue(data.importPreview)
  featuresApi.commitImport.mockImplementation(async (rows) => ({ created: rows.length }))
  featuresApi.receiptsEnabled.mockResolvedValue(false)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
