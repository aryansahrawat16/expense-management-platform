import client from './client'
import type {
  Budget, Forecast, ExpenseInput, ImportPreview, ImportResult, ReceiptScan, Recurring, RecurringInput,
  RecurringUpdate, Trends,
} from './types'

export const getBudgets = (): Promise<Budget[]> => client.get<Budget[]>('/budgets/').then(r => r.data)
export const saveBudget = (category: string, monthly_limit: number): Promise<Budget[]> =>
  client.put<Budget[]>('/budgets/', { category, monthly_limit }).then(r => r.data)
export const deleteBudget = (id: number): Promise<void> => client.delete(`/budgets/${id}`).then(() => undefined)

export const getTrends = (months = 6): Promise<Trends> =>
  client.get<Trends>('/insights/trends', { params: { months } }).then(r => r.data)
export const getForecast = (): Promise<Forecast> => client.get<Forecast>('/insights/forecast').then(r => r.data)

export const getRecurring = (): Promise<Recurring[]> => client.get<Recurring[]>('/recurring/').then(r => r.data)
export const createRecurring = (body: RecurringInput): Promise<Recurring> =>
  client.post<Recurring>('/recurring/', body).then(r => r.data)
export const updateRecurring = (id: number, body: RecurringUpdate): Promise<Recurring> =>
  client.patch<Recurring>(`/recurring/${id}`, body).then(r => r.data)
export const deleteRecurring = (id: number): Promise<void> => client.delete(`/recurring/${id}`).then(() => undefined)

const upload = <T>(url: string, file: File): Promise<T> => {
  const form = new FormData()
  form.append('file', file)
  return client.post<T>(url, form).then(r => r.data)
}
export const previewImport = (file: File) => upload<ImportPreview>('/import/preview', file)
export const commitImport = (rows: ExpenseInput[]): Promise<ImportResult> =>
  client.post<ImportResult>('/import/commit', { rows }).then(r => r.data)

export const receiptsEnabled = (): Promise<boolean> =>
  client.get<{ enabled: boolean }>('/receipts/enabled').then(r => r.data.enabled)
export const scanReceipt = (file: File) => upload<ReceiptScan>('/receipts/scan', file)
