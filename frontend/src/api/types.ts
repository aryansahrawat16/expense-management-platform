// Generated from the backend's OpenAPI schema (npm run api:types), so these can't drift from the Pydantic models.
import type { components } from './schema'

type Schemas = components['schemas']

export type User = Schemas['UserOut']
export type Token = Schemas['Token']
export type Expense = Schemas['ExpenseOut']
export type ExpenseInput = Schemas['ExpenseCreate']
export type ExpenseUpdate = Schemas['ExpenseUpdate']
export type DashboardStats = Schemas['DashboardStats']
export type CategorySummary = Schemas['CategorySummary']
export type Budget = Schemas['BudgetStatus']
export type BudgetState = Budget['status']
export type Trends = Schemas['Trends']
export type MonthTotal = Schemas['MonthTotal']
export type CategoryChange = Schemas['CategoryChange']
export type Forecast = Schemas['Forecast']
export type Recurring = Schemas['RecurringOut']
export type RecurringInput = Schemas['RecurringCreate']
export type RecurringUpdate = Schemas['RecurringUpdate']
export type ImportRow = Schemas['ImportRow']
export type ImportPreview = Schemas['ImportPreview']
export type ImportResult = Schemas['ImportResult']
export type ReceiptScan = Schemas['ReceiptScan']

export interface ExpenseFilters {
  category?: string
  start_date?: string
  end_date?: string
}

export interface ExpensePage {
  items: Expense[]
  total: number
  totalAmount: number
}

// FastAPI errors are either a message or a list of validation problems
export interface ApiError {
  response?: { status?: number; data?: { detail?: string | { msg: string }[] } }
}

export function errorMessage(err: unknown, fallback: string): string {
  const detail = (err as ApiError)?.response?.data?.detail
  if (Array.isArray(detail)) return detail.map(d => d.msg.replace('Value error, ', '')).join('. ')
  return detail || fallback
}
