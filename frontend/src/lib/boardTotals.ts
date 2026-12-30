import type { Deal, PipelineColumn, StageKey } from './types'

export const OPEN_STAGES: StageKey[] = ['new', 'qualified', 'proposal', 'negotiation']

export const expectedCents = (valueCents: number, probability: number) =>
  Math.floor((valueCents * probability + 50) / 100)

export interface BoardTotals {
  columns: { stage: StageKey; count: number; value: number; expected: number | null }[]
  openValue: number
  expected: number
  openCount: number
  allValue: number
}

/** Totals for the board header, computed from the cards so they can change before the server answers. */
export function boardTotals(columns: Pick<PipelineColumn, 'stage' | 'deals'>[]): BoardTotals {
  const cols = columns.map((c) => {
    const value = c.deals.reduce((s, d) => s + d.value_cents, 0)
    const isOpen = OPEN_STAGES.includes(c.stage)
    const expected = isOpen ? c.deals.reduce((s, d) => s + expectedCents(d.value_cents, d.probability), 0) : null
    return { stage: c.stage, count: c.deals.length, value, expected }
  })
  const open = cols.filter((c) => OPEN_STAGES.includes(c.stage))
  return {
    columns: cols,
    openValue: open.reduce((s, c) => s + c.value, 0),
    expected: open.reduce((s, c) => s + (c.expected ?? 0), 0),
    openCount: open.reduce((s, c) => s + c.count, 0),
    allValue: cols.reduce((s, c) => s + c.value, 0),
  }
}

/** Move a card as the server would (R32, R41): a new stage brings that stage's usual probability. */
export function applyMove<C extends Pick<PipelineColumn, 'stage' | 'deals'>>(
  columns: C[],
  dealId: number,
  toStage: StageKey,
  index: number,
  probabilities: Record<StageKey, number>,
): C[] {
  const card = columns.flatMap((c) => c.deals).find((d) => d.id === dealId)
  if (!card) return columns
  const moved: Deal = {
    ...card,
    stage: toStage,
    probability: card.stage === toStage ? card.probability : probabilities[toStage],
    is_late: card.is_late && OPEN_STAGES.includes(toStage),
  }
  return columns.map((c) => {
    const rest = c.deals.filter((d) => d.id !== dealId)
    if (c.stage !== toStage) return { ...c, deals: rest }
    const at = Math.max(0, Math.min(index, rest.length))
    return { ...c, deals: [...rest.slice(0, at), moved, ...rest.slice(at)].map((d, i) => ({ ...d, position: i })) }
  })
}
