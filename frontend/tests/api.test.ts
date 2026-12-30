import { QueryClient } from '@tanstack/react-query'
import { api, ApiError } from '../src/api/client'
import { optimisticMove } from '../src/api/optimisticMove'
import type { Deal, Pipeline, StageKey } from '../src/lib/types'

const PROB: Record<StageKey, number> = { new: 10, qualified: 25, proposal: 50, negotiation: 75, won: 100, lost: 0 }
const mockFetch = (status: number, body: unknown) =>
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body }))

afterEach(() => vi.unstubAllGlobals())

describe('api errors', () => {
  it("shows the API's plain-English message", async () => {
    mockFetch(422, { detail: 'Name is required.' })
    await expect(api.post('/organizations', {})).rejects.toMatchObject({ message: 'Name is required.', status: 422 })
  })
  it('falls back to a generic message when there is no detail', async () => {
    mockFetch(500, { oops: true })
    await expect(api.get('/deals')).rejects.toThrow('Something went wrong. Try again.')
  })
  it('says so when the server cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const err = (await api.get('/deals').catch((e) => e)) as ApiError
    expect(err).toBeInstanceOf(ApiError)
    expect(err.message).toMatch(/Can't reach the server/)
  })
  it('treats 204 as success with no body', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 204 }))
    await expect(api.del('/deals/1')).resolves.toBeUndefined()
  })
})

describe('optimisticMove', () => {
  const deal = (id: number, stage: StageKey): Deal => ({
    id,
    name: `D${id}`,
    organization_id: 1,
    organization_name: 'O',
    contact_id: null,
    contact_name: null,
    stage,
    value_cents: 100000,
    probability: PROB[stage],
    expected_cents: 0,
    close_date: null,
    position: 0,
    is_late: false,
  })
  const board = (): Pipeline => ({
    columns: (['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'] as StageKey[]).map((stage) => ({
      stage,
      label: stage,
      count: 0,
      value_cents: 0,
      expected_cents: null,
      deals: stage === 'new' ? [deal(1, 'new')] : [],
    })),
    totals: { open_value_cents: 0, expected_cents: 0, open_count: 0, all_value_cents: 0 },
  })
  const stageOf = (qc: QueryClient) =>
    qc.getQueryData<Pipeline>(['pipeline'])!.columns.find((c) => c.deals.length)!.stage

  it('moves the card before the server answers', async () => {
    const qc = new QueryClient()
    qc.setQueryData(['pipeline'], board())
    let seenDuringSave = ''
    const result = await optimisticMove(qc, { dealId: 1, stage: 'proposal', index: 0 }, PROB, async () => {
      seenDuringSave = stageOf(qc)
    })
    expect(result).toBeNull()
    expect(seenDuringSave).toBe('proposal')
    expect(stageOf(qc)).toBe('proposal')
  })
  it('puts the card back and returns a message when the save fails', async () => {
    const qc = new QueryClient()
    qc.setQueryData(['pipeline'], board())
    const result = await optimisticMove(qc, { dealId: 1, stage: 'won', index: 0 }, PROB, async () => {
      expect(stageOf(qc)).toBe('won')
      throw new ApiError('That deal no longer exists.', 404)
    })
    expect(stageOf(qc)).toBe('new')
    expect(result).toContain("wasn't saved")
    expect(result).toContain('That deal no longer exists.')
  })
})
