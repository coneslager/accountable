import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../src/App'
import { TEST_META } from '../src/components/MetaContext'
import type { Activity, Contact, Dashboard, Deal, Organization, Pipeline } from '../src/lib/types'
import { STAGE_ORDER } from '../src/lib/stages'

const at = (day: number) => new Date(2026, 11, day, 9, 30).toISOString()

export const acme: Organization = {
  id: 1,
  name: 'Acme',
  website: 'acme.example',
  industry: 'Tools',
  notes: 'Good client',
  contact_count: 1,
  open_deal_count: 1,
  open_value_cents: 500000,
}
export const bolt: Organization = { id: 2, name: 'Bolt', website: null, industry: null, notes: null }
export const ann: Contact = {
  id: 1,
  name: 'Ann Lee',
  email: 'ann@acme.example',
  phone: '555-0101',
  job_title: 'Buyer',
  organization_id: 1,
  organization_name: 'Acme',
  status: 'customer',
}
export const bo: Contact = {
  id: 2,
  name: 'Bo Free',
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  status: 'lead',
}
export const rollout: Deal = {
  id: 1,
  name: 'Rollout',
  organization_id: 1,
  organization_name: 'Acme',
  contact_id: 1,
  contact_name: 'Ann Lee',
  stage: 'proposal',
  value_cents: 500000,
  probability: 50,
  expected_cents: 250000,
  close_date: '2026-12-01',
  position: 0,
  is_late: true,
}
export const renewal: Deal = {
  ...rollout,
  id: 2,
  name: 'Renewal',
  organization_id: 2,
  organization_name: 'Bolt',
  contact_id: null,
  contact_name: null,
  stage: 'won',
  probability: 100,
  close_date: null,
  is_late: false,
}

const activity = (over: Partial<Activity>): Activity => ({
  id: 1,
  type: 'call',
  description: 'Rang about pricing',
  occurred_at: at(23),
  contact_id: 1,
  deal_id: 1,
  contact_name: 'Ann Lee',
  deal_name: 'Rollout',
  organization_name: 'Acme',
  follow_up_date: '2026-12-20',
  done: false,
  ...over,
})
export const call = activity({})
export const note = activity({
  id: 2,
  type: 'note',
  description: 'Sent brochure',
  occurred_at: at(22),
  deal_id: null,
  deal_name: null,
  follow_up_date: null,
})

export const pipeline: Pipeline = {
  columns: STAGE_ORDER.map((stage) => {
    const deals = [rollout, renewal].filter((d) => d.stage === stage)
    return {
      stage,
      label: TEST_META.stages.find((s) => s.key === stage)!.label,
      count: deals.length,
      value_cents: deals.length * 500000,
      expected_cents: stage === 'won' || stage === 'lost' ? null : deals.length * 250000,
      deals,
    }
  }),
  totals: { open_value_cents: 500000, expected_cents: 250000, open_count: 1, all_value_cents: 1000000 },
}

export const dashboard: Dashboard = {
  today: TEST_META.today,
  kpis: {
    revenue_won_cents: 900000,
    revenue_won_last_cents: 400000,
    deals_won: 3,
    deals_won_last: 1,
    open_value_cents: 500000,
    open_count: 1,
    expected_cents: 250000,
  },
  months: [
    { month: '2026-11', revenue_cents: 400000, won: 1, lost: 1 },
    { month: '2026-12', revenue_cents: 900000, won: 3, lost: 0 },
  ],
  funnel: [{ stage: 'new', label: 'New', value_cents: 1000000, count: 2, share: 1 }],
  follow_ups: [{ ...call, overdue: true }],
  overdue_count: 1,
  recent_activity: [call, note],
}

const impact = { kind: 'organization', name: 'Acme', deals: 1, activities: 2, contacts_unlinked: 1 }

const GET: Record<string, unknown> = {
  '/meta': TEST_META,
  '/dashboard': dashboard,
  '/organizations': [acme, bolt],
  '/organizations/1': { ...acme, contacts: [ann], deals: [rollout] },
  '/organizations/2': { ...bolt, contacts: [], deals: [] },
  '/contacts': [ann, bo],
  '/contacts/1': { ...ann, organization: { id: 1, name: 'Acme' }, deals: [rollout] },
  '/contacts/2': { ...bo, organization: null, deals: [] },
  '/deals': [rollout, renewal],
  '/deals/1': rollout,
  '/deals/pipeline': pipeline,
  '/activities': [call, note],
  '/organizations/1/delete-impact': impact,
  '/contacts/1/delete-impact': { kind: 'contact', name: 'Ann Lee', activities: 1, deals_unlinked: 1 },
  '/deals/1/delete-impact': { kind: 'deal', name: 'Rollout', activities: 2 },
}

export interface Call {
  method: string
  path: string
  body?: unknown
}

/**
 * Replaces fetch with canned answers. `responses` maps "METHOD /path" to a body, or to an Error for a
 * failed request with that message. Returns the requests that change something.
 */
export function fakeApi(responses: Record<string, unknown> = {}) {
  const writes: Call[] = []
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    const path = url.replace(/^\/api/, '')
    if (method !== 'GET') writes.push({ method, path, body: init?.body && JSON.parse(String(init.body)) })
    const key = `${method} ${path}`
    const fallback = method === 'GET' ? (GET[path] ?? GET[path.split('?')[0]]) : { id: 1 }
    const body = key in responses ? responses[key] : fallback
    if (body instanceof Error) return Response.json({ detail: body.message }, { status: 422 })
    if (method === 'DELETE') return new Response(null, { status: 204 })
    return Response.json(body)
  })
  return writes
}

export function renderAt(path: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
