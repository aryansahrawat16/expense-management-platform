import { CheckCircle2, AlertTriangle, XCircle, Trash2 } from 'lucide-react'
import { STATUS, money } from '../constants'
import type { Budget } from '../api/types'

const ICONS = { ok: CheckCircle2, warning: AlertTriangle, over: XCircle }
// stripes make an over-budget bar look different from a full one even without color
const OVER_STRIPES = 'repeating-linear-gradient(135deg, rgba(255,255,255,0.45) 0 4px, transparent 4px 8px)'

interface Props {
  budgets: Budget[]
  onDelete?: (budget: Budget) => void
}

export default function BudgetBars({ budgets, onDelete }: Props) {
  return (
    <ul className="space-y-4">
      {budgets.map(b => {
        const s = STATUS[b.status]
        const Icon = ICONS[b.status]
        return (
          <li key={b.id}>
            <div className="flex items-center justify-between gap-3 text-sm mb-1.5">
              <span className="font-medium text-gray-800">{b.category}</span>
              <span className="flex items-center gap-3">
                <span className={`flex items-center gap-1 text-xs font-medium ${s.text}`}>
                  <Icon size={14} aria-hidden="true" /> {s.label}
                </span>
                {onDelete && (
                  <button onClick={() => onDelete(b)} aria-label={`Remove ${b.category} budget`}
                    className="p-1.5 rounded text-gray-500 hover:text-red-700 hover:bg-red-50 transition">
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                )}
              </span>
            </div>
            <div className="relative h-2.5 rounded bg-gray-100 overflow-hidden" role="progressbar"
              aria-valuenow={Math.min(b.percent, 100)} aria-valuemin={0} aria-valuemax={100}
              aria-valuetext={`${b.percent}% used, ${s.label.toLowerCase()}`} aria-label={`${b.category} budget`}>
              <div className="h-full rounded transition-all"
                style={{ width: `${Math.min(b.percent, 100)}%`, background: s.color, backgroundImage: b.status === 'over' ? OVER_STRIPES : undefined }} />
              <div className="absolute inset-y-0 w-0.5 bg-gray-700/60" style={{ left: '80%' }} aria-hidden="true" />
            </div>
            <div className="flex justify-between text-xs text-gray-500 mt-1">
              <span>{money(b.spent)} of {money(b.monthly_limit)} ({b.percent}%)</span>
              <span>{b.remaining >= 0 ? `${money(b.remaining)} left` : `${money(-b.remaining)} over`}</span>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
