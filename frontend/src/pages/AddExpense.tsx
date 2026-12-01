import { useState, useEffect, type ChangeEvent, type FormEvent } from 'react'
import usePageTitle from '../hooks/usePageTitle'
import { useNavigate, useParams } from 'react-router-dom'
import { Camera, Loader2, Check } from 'lucide-react'
import { createExpense, updateExpense, getExpense } from '../api/expenses'
import { receiptsEnabled, scanReceipt } from '../api/features'
import { CATEGORIES } from '../constants'
import { errorMessage } from '../api/types'

const today = () => new Date().toISOString().slice(0, 10)
interface ExpenseForm {
  title: string
  amount: string
  category: string
  date: string
  notes: string
}

const empty = (): ExpenseForm => ({ title: '', amount: '', category: 'Food & Dining', date: today(), notes: '' })
const fieldCls = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500'

export default function AddExpense() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  usePageTitle(isEdit ? 'Edit expense' : 'Add expense')
  const [form, setForm] = useState<ExpenseForm>(empty)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [canScan, setCanScan] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [scanned, setScanned] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    if (id) {
      getExpense(id).then(exp =>
        setForm({ title: exp.title, amount: String(exp.amount), category: exp.category, date: exp.date, notes: exp.notes || '' }))
    } else {
      receiptsEnabled().then(setCanScan).catch(() => setCanScan(false))
    }
  }, [id])

  const set = (field: keyof ExpenseForm) =>
    (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm(f => ({ ...f, [field]: e.target.value }))

  const handleScan = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError('')
    setScanning(true)
    try {
      const r = await scanReceipt(file)
      setForm({ title: r.title, amount: String(r.amount), category: r.category, date: r.date || today(), notes: r.notes })
      setScanned(true)
    } catch (err) {
      setError(errorMessage(err, 'Could not scan that receipt'))
    } finally {
      setScanning(false)
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (parseFloat(form.amount) <= 0) { setError('Amount must be greater than 0'); return }
    setLoading(true)
    try {
      const payload = { ...form, amount: parseFloat(form.amount) }
      if (id) await updateExpense(parseInt(id), payload)
      else await createExpense(payload)
      navigate('/expenses')
    } catch (err) {
      setError(errorMessage(err, 'Something went wrong'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-lg">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">{isEdit ? 'Edit Expense' : 'Add Expense'}</h1>

      {canScan && (
        <label className={`mb-4 flex items-center gap-3 bg-white border border-gray-200 rounded-xl p-4 transition ${scanning ? 'opacity-70' : 'cursor-pointer hover:border-sky-400'}`}>
          <div className="p-2.5 rounded-lg bg-sky-50">
            {scanning ? <Loader2 size={20} className="text-sky-700 animate-spin" aria-hidden="true" /> : <Camera size={20} className="text-sky-700" aria-hidden="true" />}
          </div>
          <div>
            <p aria-live="polite" className="text-sm font-semibold text-gray-900">{scanning ? 'Reading your receipt...' : 'Scan a receipt'}</p>
            <p className="text-xs text-gray-500">{scanning ? 'Takes a few seconds' : 'Upload a photo to fill in the form'}</p>
          </div>
          <input type="file" accept="image/*" capture="environment" onChange={handleScan} disabled={scanning} className="sr-only" />
        </label>
      )}

      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <div role="alert" className="bg-red-50 text-red-700 text-sm rounded-lg px-4 py-2">{error}</div>}
          {scanned && (
            <div role="status" className="flex items-center gap-2 bg-sky-50 text-sky-800 text-sm rounded-lg px-4 py-2">
              <Check size={16} aria-hidden="true" /> Filled in from the receipt, double check before saving.
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="title">Title</label>
            <input id="title" type="text" required value={form.title} onChange={set('title')} className={fieldCls} placeholder="e.g. Grocery run" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="amount">Amount ($)</label>
              <input id="amount" type="number" required min="0.01" step="0.01" value={form.amount} onChange={set('amount')} className={fieldCls} placeholder="0.00" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="date">Date</label>
              <input id="date" type="date" required value={form.date} onChange={set('date')} className={fieldCls} />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="category">Category</label>
            <select id="category" value={form.category} onChange={set('category')} className={fieldCls}>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="notes">Notes <span className="text-gray-500 font-normal">(optional)</span></label>
            <textarea id="notes" value={form.notes} onChange={set('notes')} rows={3} className={`${fieldCls} resize-none`} placeholder="Any extra details..." />
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={() => navigate('/expenses')}
              className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm font-medium hover:bg-gray-50 transition">
              Cancel
            </button>
            <button type="submit" disabled={loading}
              className="flex-1 bg-sky-700 hover:bg-sky-800 text-white font-semibold rounded-lg py-2 text-sm transition disabled:opacity-50">
              {loading ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
