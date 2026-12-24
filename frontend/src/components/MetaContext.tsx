import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { Meta, StageKey } from '../lib/types'

interface AppMeta {
  meta: Meta
  today: string
  probabilities: Record<StageKey, number>
  stageLabel: (key: StageKey) => string
}

const Ctx = createContext<AppMeta | null>(null)

export function MetaProvider({ meta, children }: { meta: Meta; children: ReactNode }) {
  const value = useMemo<AppMeta>(() => {
    const probabilities = Object.fromEntries(meta.stages.map((s) => [s.key, s.probability])) as Record<StageKey, number>
    const labels = Object.fromEntries(meta.stages.map((s) => [s.key, s.label])) as Record<StageKey, string>
    return { meta, today: meta.today, probabilities, stageLabel: (k) => labels[k] ?? k }
  }, [meta])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAppMeta(): AppMeta {
  const v = useContext(Ctx)
  if (!v) throw new Error('MetaProvider is missing')
  return v
}

export const TEST_META: Meta = {
  stages: [
    { key: 'new', label: 'New', probability: 10 },
    { key: 'qualified', label: 'Qualified', probability: 25 },
    { key: 'proposal', label: 'Proposal', probability: 50 },
    { key: 'negotiation', label: 'Negotiation', probability: 75 },
    { key: 'won', label: 'Won', probability: 100 },
    { key: 'lost', label: 'Lost', probability: 0 },
  ],
  statuses: [
    { key: 'lead', label: 'Lead' },
    { key: 'qualified', label: 'Qualified' },
    { key: 'customer', label: 'Customer' },
  ],
  activity_types: [
    { key: 'note', label: 'Note', user: true },
    { key: 'call', label: 'Call', user: true },
    { key: 'email', label: 'Email', user: true },
    { key: 'stage_change', label: 'Stage change', user: false },
  ],
  today: '2026-12-23',
}
