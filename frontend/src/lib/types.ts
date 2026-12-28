export type StageKey = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost'
export type StatusKey = 'lead' | 'qualified' | 'customer'
export type ActivityType = 'note' | 'call' | 'email' | 'stage_change'

export interface Meta {
  stages: { key: StageKey; label: string; probability: number }[]
  statuses: { key: StatusKey; label: string }[]
  activity_types: { key: ActivityType; label: string; user: boolean }[]
  today: string
}

export interface Organization {
  id: number
  name: string
  website: string | null
  industry: string | null
  notes: string | null
  contact_count?: number
  open_deal_count?: number
  open_value_cents?: number
}

export interface Contact {
  id: number
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  organization_id: number | null
  organization_name: string | null
  status: StatusKey
}

export interface Deal {
  id: number
  name: string
  organization_id: number
  organization_name: string
  contact_id: number | null
  contact_name: string | null
  stage: StageKey
  value_cents: number
  probability: number
  expected_cents: number
  close_date: string | null
  position: number
  is_late: boolean
  /** The close date the deal would have if reopened: its own unless it has been Won or Lost. */
  reopen_close_date?: string | null
}

export interface Activity {
  id: number
  type: ActivityType
  description: string
  occurred_at: string
  contact_id: number | null
  deal_id: number | null
  contact_name: string | null
  deal_name: string | null
  organization_name: string | null
  follow_up_date: string | null
  done: boolean
}

export interface OrganizationDetail extends Organization {
  contacts: Contact[]
  deals: Deal[]
}

export interface ContactDetail extends Contact {
  organization: { id: number; name: string } | null
  deals: Deal[]
}

export interface PipelineColumn {
  stage: StageKey
  label: string
  count: number
  value_cents: number
  expected_cents: number | null
  deals: Deal[]
}

export interface Pipeline {
  columns: PipelineColumn[]
  totals: { open_value_cents: number; expected_cents: number; open_count: number; all_value_cents: number }
}

export interface FollowUp extends Activity {
  overdue: boolean
}

export interface Dashboard {
  today: string
  kpis: {
    revenue_won_cents: number
    revenue_won_last_cents: number
    deals_won: number
    deals_won_last: number
    open_value_cents: number
    open_count: number
    expected_cents: number
  }
  months: { month: string; revenue_cents: number; won: number; lost: number }[]
  funnel: { stage: StageKey; label: string; value_cents: number; count: number; share: number }[]
  follow_ups: FollowUp[]
  overdue_count: number
  recent_activity: Activity[]
}

export type DeleteKind = 'organizations' | 'contacts' | 'deals' | 'activities'

export interface DeleteImpact {
  kind: 'organization' | 'contact' | 'deal'
  name: string
  deals?: number
  activities?: number
  contacts_unlinked?: number
  deals_unlinked?: number
  won_deals?: number
  won_value_cents?: number
}
