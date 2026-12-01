import client, { API_BASE } from './client'
import type { DashboardStats, Expense, ExpenseFilters, ExpenseInput, ExpensePage, ExpenseUpdate } from './types'

export const PAGE_SIZE = 50

export const getDashboard = (params: ExpenseFilters = {}): Promise<DashboardStats> =>
  client.get<DashboardStats>('/expenses/dashboard', { params }).then(r => r.data)

// the API returns one page; totals for the whole filtered list come back in headers
export const getExpenses = (params: ExpenseFilters = {}, offset = 0): Promise<ExpensePage> =>
  client.get<Expense[]>('/expenses/', { params: { ...params, limit: PAGE_SIZE, offset } }).then(r => ({
    items: r.data,
    total: Number(r.headers['x-total-count'] ?? r.data.length),
    totalAmount: Number(r.headers['x-total-amount'] ?? 0),
  }))

export const getExpense = (id: number | string): Promise<Expense> =>
  client.get<Expense>(`/expenses/${id}`).then(r => r.data)

export const createExpense = (data: ExpenseInput): Promise<Expense> =>
  client.post<Expense>('/expenses/', data).then(r => r.data)

export const updateExpense = (id: number, data: ExpenseUpdate): Promise<Expense> =>
  client.put<Expense>(`/expenses/${id}`, data).then(r => r.data)

export const deleteExpense = (id: number): Promise<void> => client.delete(`/expenses/${id}`).then(() => undefined)

export const exportCSV = (params: ExpenseFilters = {}): void => {
  const token = localStorage.getItem('token')
  const query = new URLSearchParams(params as Record<string, string>).toString()
  const url = `${API_BASE}/expenses/export/csv${query ? '?' + query : ''}`
  fetch(url, { headers: { Authorization: `Bearer ${token}` } })
    .then(res => res.blob())
    .then(blob => {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = 'expenses.csv'
      a.click()
      URL.revokeObjectURL(a.href)
    })
}
