import { useId, useState, type ReactNode } from 'react'
import { Table2 } from 'lucide-react'

// A chart is an SVG picture, so screen readers get the one-sentence summary instead,
// and anyone can open the exact numbers as a table.
interface Props {
  summary: string
  children: ReactNode
  tableTitle?: string
  columns?: string[]
  rows?: string[][]
}

export default function ChartFigure({ summary, columns = [], rows, children, tableTitle }: Props) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const hasTable = Boolean(rows?.length)

  return (
    <figure>
      <div role="img" aria-label={summary}>{children}</div>
      {hasTable && (
        <>
          <figcaption className="mt-2">
            <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-controls={`${id}-table`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-800 hover:underline py-1">
              <Table2 size={14} aria-hidden="true" />
              {open ? 'Hide table' : 'Show as table'}
            </button>
          </figcaption>
          <div id={`${id}-table`} hidden={!open} className="relative mt-2 overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">{tableTitle}</caption>
              <thead className="text-xs text-gray-600 text-left">
                <tr>{columns.map(c => <th key={c} scope="col" className="py-1.5 pr-4 font-medium">{c}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rows!.map(row => (
                  <tr key={row[0]}>
                    <th scope="row" className="py-1.5 pr-4 font-normal text-left text-gray-800">{row[0]}</th>
                    {row.slice(1).map((cell, i) => <td key={i} className="py-1.5 pr-4 text-gray-900">{cell}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </figure>
  )
}
