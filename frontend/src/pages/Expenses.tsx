import { useEffect, useRef, useState } from 'react'
import usePageTitle from '../hooks/usePageTitle'
import { getExpenses, deleteExpense, exportCSV } from '../api/expenses'
import { Trash2, Pencil, Download, Filter, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CATEGORIES, CATEGORY_COLORS } from '../constants'
import type { Expense, ExpenseFilters } from '../api/types'

export default function Expenses() {
  usePageTitle('Expenses')
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [total, setTotal] = useState(0)
  const [totalAmount, setTotalAmount] = useState(0)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState({ category: '', start_date: '', end_date: '' })
  const [applied, setApplied] = useState<ExpenseFilters>({})
  const [deleting, setDeleting] = useState<number | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const tableRef = useRef<HTMLTableElement>(null)

  const load = (params: ExpenseFilters) => {
    setLoading(true)
    const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v))
    getExpenses(clean).then(page => {
      setExpenses(page.items)
      setTotal(page.total)
      setTotalAmount(page.totalAmount)
    }).finally(() => setLoading(false))
  }

  useEffect(() => { load({}) }, [])

  const loadMore = async () => {
    setLoadingMore(true)
    try {
      const clean = Object.fromEntries(Object.entries(applied).filter(([, v]) => v))
      const page = await getExpenses(clean, expenses.length)
      const shown = expenses.length + page.items.length
      setExpenses(prev => [...prev, ...page.items])
      setTotal(page.total)
      setTotalAmount(page.totalAmount)
      setAnnouncement(`Showing ${shown} of ${page.total} expenses`)
    } finally {
      setLoadingMore(false)
    }
  }

  const applyFilters = () => {
    setApplied(filters)
    load(filters)
  }

  const clearFilters = () => {
    const empty = { category: '', start_date: '', end_date: '' }
    setFilters(empty)
    setApplied(empty)
    load(empty)
  }

  const handleDelete = async (expense: Expense) => {
    if (!confirm(`Delete ${expense.title}?`)) return
    setDeleting(expense.id)
    await deleteExpense(expense.id)
    setExpenses(prev => prev.filter(e => e.id !== expense.id))
    setTotal(t => t - 1)
    setTotalAmount(a => a - expense.amount)
    setDeleting(null)
    setAnnouncement(`Deleted ${expense.title}`)
    tableRef.current?.focus()
  }


  const handleExport = () => {
    const clean = Object.fromEntries(Object.entries(applied).filter(([, v]) => v))
    exportCSV(clean)
  }

  const hasFilters = Object.values(applied).some(Boolean)

  return (
    <div className="space-y-6">
      <p role="status" className="sr-only">{announcement}</p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900">Expenses</h1>
        <div className="flex flex-wrap gap-2">
          <button onClick={handleExport} className="flex items-center gap-2 px-4 py-2 text-sm bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition text-gray-700">
            <Download size={16} aria-hidden="true" /> Export CSV
          </button>
          <Link to="/add" className="flex items-center gap-2 px-4 py-2 text-sm bg-sky-700 text-white rounded-lg hover:bg-sky-800 transition font-medium">
            + Add Expense
          </Link>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <div className="flex items-center gap-2 mb-3">
          <Filter size={16} className="text-gray-500" aria-hidden="true" />
          <h2 className="text-sm font-medium text-gray-700">Filter</h2>
          {hasFilters && (
            <button onClick={clearFilters} className="ml-auto flex items-center gap-1 text-xs text-gray-600 hover:text-red-700">
              <X size={14} aria-hidden="true" /> Clear filters
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <label htmlFor="filter-category" className="sr-only">Category</label>
          <select
            id="filter-category"
            value={filters.category}
            onChange={e => setFilters(f => ({ ...f, category: e.target.value }))}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            <option value="">All Categories</option>
            {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <label htmlFor="filter-from" className="sr-only">From date</label>
          <input id="filter-from" type="date" value={filters.start_date} onChange={e => setFilters(f => ({ ...f, start_date: e.target.value }))}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
          <label htmlFor="filter-to" className="sr-only">To date</label>
          <input id="filter-to" type="date" value={filters.end_date} onChange={e => setFilters(f => ({ ...f, end_date: e.target.value }))}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
          <button onClick={applyFilters} className="bg-sky-700 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-sky-800 transition">
            Apply
          </button>
        </div>
      </div>

      <div className="relative bg-white rounded-xl border border-gray-200 overflow-x-auto">
        {loading ? (
          <div role="status" className="text-center py-12 text-gray-500">Loading expenses...</div>
        ) : expenses.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <p className="font-medium">No expenses found</p>
            <p className="text-sm mt-1">{hasFilters ? 'Try adjusting your filters' : 'Add your first expense!'}</p>
          </div>
        ) : (
          <table ref={tableRef} tabIndex={-1} className="w-full text-sm">
            <caption className="sr-only">Your expenses, newest first</caption>
            <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
              <tr>
                <th scope="col" className="px-4 py-3 text-left">Title</th>
                <th scope="col" className="px-4 py-3 text-left">Category</th>
                <th scope="col" className="px-4 py-3 text-left">Date</th>
                <th scope="col" className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {expenses.map(e => (
                <tr key={e.id} className="hover:bg-gray-50 transition">
                  <td className="px-4 py-3">
                    <div className="font-medium text-gray-900">{e.title}</div>
                    {e.notes && <div className="text-xs text-gray-500 mt-0.5 truncate max-w-xs">{e.notes}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${CATEGORY_COLORS[e.category] || 'bg-gray-100 text-gray-600'}`}>
                      {e.category}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500">{e.date}</td>
                  <td className="px-4 py-3 text-right font-semibold text-gray-900">${e.amount.toFixed(2)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <Link to={`/edit/${e.id}`} aria-label={`Edit ${e.title}`} className="p-1.5 rounded-lg text-gray-500 hover:text-sky-700 hover:bg-sky-50 transition">
                        <Pencil size={15} aria-hidden="true" />
                      </Link>
                      <button onClick={() => handleDelete(e)} disabled={deleting === e.id} aria-label={`Delete ${e.title}`}
                        className="p-1.5 rounded-lg text-gray-500 hover:text-red-700 hover:bg-red-50 transition disabled:opacity-40">
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-gray-50">
              <tr>
                <td colSpan={3} className="px-4 py-3 text-sm text-gray-500 font-medium">
                  {total} expense{total !== 1 ? 's' : ''}
                </td>
                <td className="px-4 py-3 text-right font-bold text-gray-900">
                  ${totalAmount.toFixed(2)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        )}
        {!loading && expenses.length < total && (
          <div className="border-t border-gray-100 p-3 text-center">
            <button type="button" onClick={loadMore} disabled={loadingMore}
              className="px-4 py-2 text-sm font-medium text-sky-800 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-60">
              {loadingMore ? 'Loading...' : `Show more (${total - expenses.length} more)`}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
