import type { Budget, DashboardStats, Expense, Forecast, ImportPreview, Recurring, Trends, User } from '../api/types'

export const user: User = { id: 1, email: 'aryan@example.com', name: 'Aryan', created_at: '2026-01-01T00:00:00Z' }

export const expenses: Expense[] = [
  { id: 3, title: 'Groceries', amount: 340, category: 'Food & Dining', date: '2026-12-01', notes: '', owner_id: 1, created_at: '2026-12-01T10:00:00Z' },
  { id: 2, title: 'Concert tickets', amount: 90, category: 'Entertainment', date: '2026-12-01', notes: 'Floor seats', owner_id: 1, created_at: '2026-12-01T10:00:00Z' },
  { id: 1, title: 'Rent', amount: 900, category: 'Housing', date: '2026-11-01', notes: '', owner_id: 1, created_at: '2026-11-01T10:00:00Z' },
]

export const dashboard: DashboardStats = {
  total_spent: 1330, total_this_month: 430, total_expenses: 3,
  category_breakdown: [
    { category: 'Housing', total: 900, count: 1 },
    { category: 'Food & Dining', total: 340, count: 1 },
    { category: 'Entertainment', total: 90, count: 1 },
  ],
}

export const trends: Trends = {
  months: [
    { month: '2026-07', total: 1501 }, { month: '2026-08', total: 3301 }, { month: '2026-09', total: 1501 },
    { month: '2026-10', total: 1501 }, { month: '2026-11', total: 1501 }, { month: '2026-12', total: 502 },
  ],
  this_month_total: 502, last_month_total: 1501, change_pct: -66.6, projected_month_total: 15562,
  categories: [{ category: 'Housing', this_month: 0, last_month: 900, change_pct: -100 }],
}

export const budgets: Budget[] = [
  { id: 1, category: 'Entertainment', monthly_limit: 60, spent: 90, remaining: -30, percent: 150, status: 'over' },
  { id: 2, category: 'Food & Dining', monthly_limit: 450, spent: 412, remaining: 38, percent: 91.6, status: 'warning' },
  { id: 3, category: 'Transportation', monthly_limit: 300, spent: 0, remaining: 300, percent: 0, status: 'ok' },
]

export const forecast: Forecast = { month: '2026-12', predicted_total: 1879.56 }

export const recurring: Recurring[] = [
  { id: 1, title: 'Spotify', amount: 11.99, category: 'Entertainment', notes: '', frequency: 'monthly', next_date: '2027-01-01', active: true },
]

export const importPreview: ImportPreview = {
  rows: [
    { title: 'Starbucks', amount: 6.45, date: '2026-11-03', category: 'Food & Dining', category_source: 'keyword', duplicate: false },
    { title: 'Amazon.Ca Order', amount: 34.99, date: '2026-11-04', category: 'Shopping', category_source: 'keyword', duplicate: false },
    { title: 'Groceries', amount: 340, date: '2026-12-01', category: 'Food & Dining', category_source: 'history', duplicate: true },
  ],
  skipped: 1,
  detected_format: 'Header row, single amount column',
}
