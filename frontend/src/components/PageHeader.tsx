import type { ReactNode } from 'react'
import { formatLongDate } from '../lib/dates'
import { useAppMeta } from './MetaContext'

export function PageHeader({ title, accent, children }: { title: string; accent?: string; children?: ReactNode }) {
  const { today } = useAppMeta()
  return (
    <header className="mb-[22px] flex items-end justify-between gap-4">
      <div>
        <h1 className="text-[28px] font-semibold tracking-[-0.01em]">{title}</h1>
        {accent && <p className="mt-0.5 font-serif text-[22px] opacity-80">{accent}</p>}
      </div>
      <div className="flex items-center gap-4">
        {children}
        <div className="num text-xs opacity-70">{formatLongDate(today)}</div>
      </div>
    </header>
  )
}
