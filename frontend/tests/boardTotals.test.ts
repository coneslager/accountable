import { applyMove, boardTotals } from '../src/lib/boardTotals'
import type { Deal, PipelineColumn, StageKey } from '../src/lib/types'

const PROB: Record<StageKey, number> = { new: 10, qualified: 25, proposal: 50, negotiation: 75, won: 100, lost: 0 }
const STAGES: StageKey[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']

const deal = (id: number, stage: StageKey, dollars: number, probability = PROB[stage]): Deal => ({
  id,
  name: `D${id}`,
  organization_id: 1,
  organization_name: 'Org',
  contact_id: null,
  contact_name: null,
  stage,
  value_cents: dollars * 100,
  probability,
  expected_cents: 0,
  close_date: null,
  position: 0,
  is_late: false,
})

const board = (deals: Deal[]): Pick<PipelineColumn, 'stage' | 'deals'>[] =>
  STAGES.map((stage) => ({ stage, deals: deals.filter((d) => d.stage === stage) }))

const base = () =>
  board([
    deal(1, 'new', 1000),
    deal(2, 'new', 2000),
    deal(3, 'proposal', 4000),
    deal(4, 'won', 5000),
    deal(5, 'lost', 700),
  ])

describe('boardTotals', () => {
  it('sums each column and the open board', () => {
    const t = boardTotals(base())
    expect(t.columns.find((c) => c.stage === 'new')).toEqual({ stage: 'new', count: 2, value: 300000, expected: 30000 })
    expect(t.columns.find((c) => c.stage === 'proposal')?.expected).toBe(200000)
    expect(t.openValue).toBe(700000)
    expect(t.expected).toBe(230000)
    expect(t.openCount).toBe(3)
    expect(t.allValue).toBe(1270000)
  })
  it('gives closed columns no expected revenue', () => {
    const t = boardTotals(base())
    expect(t.columns.find((c) => c.stage === 'won')).toEqual({ stage: 'won', count: 1, value: 500000, expected: null })
    expect(t.columns.find((c) => c.stage === 'lost')?.expected).toBeNull()
  })
})

describe('applyMove', () => {
  it('across columns changes stage and probability, and the totals', () => {
    const moved = applyMove(base(), 1, 'proposal', 0, PROB)
    const t = boardTotals(moved)
    expect(moved.find((c) => c.stage === 'proposal')!.deals.map((d) => [d.id, d.probability])).toEqual([
      [1, 50],
      [3, 50],
    ])
    expect(t.columns.find((c) => c.stage === 'new')).toMatchObject({ count: 1, value: 200000, expected: 20000 })
    expect(t.columns.find((c) => c.stage === 'proposal')).toMatchObject({ count: 2, value: 500000, expected: 250000 })
    expect(t.openValue).toBe(700000)
  })
  it('within a column keeps the totals and renumbers positions', () => {
    const before = boardTotals(base())
    const moved = applyMove(base(), 2, 'new', 0, PROB)
    const col = moved.find((c) => c.stage === 'new')!
    expect(col.deals.map((d) => [d.id, d.position])).toEqual([
      [2, 0],
      [1, 1],
    ])
    expect(boardTotals(moved)).toEqual(before)
  })
  it('keeps a hand-set probability when the stage does not change', () => {
    const b = board([deal(1, 'new', 1000, 33), deal(2, 'new', 1000)])
    expect(applyMove(b, 2, 'new', 0, PROB)[0].deals.find((d) => d.id === 1)!.probability).toBe(33)
  })
  it('into Won removes it from the open totals', () => {
    const t = boardTotals(applyMove(base(), 3, 'won', 1, PROB))
    expect(t.openValue).toBe(300000)
    expect(t.columns.find((c) => c.stage === 'won')).toMatchObject({ count: 2, value: 900000, expected: null })
  })
  it('into Lost sets probability to 0', () => {
    const moved = applyMove(base(), 3, 'lost', 0, PROB)
    expect(moved.find((c) => c.stage === 'lost')!.deals[0]).toMatchObject({ id: 3, probability: 0 })
  })
  it('drops the late mark when a card is closed, and keeps it between open stages', () => {
    const b = board([{ ...deal(1, 'new', 1000), is_late: true }])
    const lateIn = (stage: StageKey) => applyMove(b, 1, stage, 0, PROB).flatMap((c) => c.deals)[0].is_late
    expect([lateIn('won'), lateIn('lost'), lateIn('proposal')]).toEqual([false, false, true])
  })
  it('clamps an index past the end', () => {
    const moved = applyMove(base(), 1, 'qualified', 99, PROB)
    expect(moved.find((c) => c.stage === 'qualified')!.deals.map((d) => d.id)).toEqual([1])
  })
  it('does nothing for an unknown card', () => {
    const b = base()
    expect(applyMove(b, 999, 'won', 0, PROB)).toBe(b)
  })
})
