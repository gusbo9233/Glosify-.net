import { useApp } from '@/hooks/use-app'
import type { ReactNode } from 'react'

export function Table({ columns, rows }: { columns: string[]; rows: ReactNode[][] }) {
  const { t } = useApp()
  return (
    <div className="data-wrap">
      <table className="data">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j}>{cell ?? '–'}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p className="muted mt-4">{t('Admin.Empty')}</p>}
    </div>
  )
}
