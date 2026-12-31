import type { StageKey, StatusKey } from './types'

export const STAGE_ORDER: StageKey[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']

export const STAGE_COLOR: Record<StageKey, string> = {
  new: 'var(--color-stage-new)',
  qualified: 'var(--color-stage-qualified)',
  proposal: 'var(--color-stage-proposal)',
  negotiation: 'var(--color-stage-negotiation)',
  won: 'var(--color-stage-won)',
  lost: 'var(--color-stage-lost)',
}

/** Text colour on the solid stage colour. */
export const STAGE_TEXT: Record<StageKey, string> = {
  new: 'var(--color-stage-new-text)',
  qualified: 'var(--color-stage-qualified-text)',
  proposal: 'var(--color-stage-proposal-text)',
  negotiation: 'var(--color-stage-negotiation-text)',
  won: 'var(--color-stage-won-text)',
  lost: 'var(--color-stage-lost-text)',
}

/** Column backgrounds on the board. */
export const STAGE_TINT: Record<StageKey, string> = {
  new: 'var(--color-stage-new-tint)',
  qualified: 'var(--color-stage-qualified-tint)',
  proposal: 'var(--color-stage-proposal-tint)',
  negotiation: 'var(--color-stage-negotiation-tint)',
  won: 'var(--color-stage-won-tint)',
  lost: 'var(--color-stage-lost-tint)',
}

export const STATUS_TINT: Record<StatusKey, string> = {
  lead: 'var(--color-status-lead)',
  qualified: 'var(--color-status-qualified)',
  customer: 'var(--color-status-customer)',
}
