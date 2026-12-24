import type { StageKey, StatusKey } from './types'

export const STAGE_ORDER: StageKey[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']

export const STAGE_COLOR: Record<StageKey, string> = {
  new: '#06D6A0',
  qualified: '#FFC145',
  proposal: '#F78C6B',
  negotiation: '#118AB2',
  won: '#073B4C',
  lost: '#CDD8DB',
}

/** Text colour on the solid stage colour. */
export const STAGE_TEXT: Record<StageKey, string> = {
  new: '#073B4C',
  qualified: '#073B4C',
  proposal: '#073B4C',
  negotiation: '#FFFFFF',
  won: '#FFFFFF',
  lost: '#073B4C',
}

/** Column backgrounds on the board. */
export const STAGE_TINT: Record<StageKey, string> = {
  new: 'rgba(6,214,160,.16)',
  qualified: 'rgba(255,193,69,.22)',
  proposal: 'rgba(247,140,107,.2)',
  negotiation: 'rgba(17,138,178,.15)',
  won: 'rgba(7,59,76,.12)',
  lost: 'rgba(205,216,219,.55)',
}

export const STATUS_TINT: Record<StatusKey, string> = {
  lead: 'rgba(255,193,69,.4)',
  qualified: 'rgba(17,138,178,.2)',
  customer: 'rgba(6,214,160,.3)',
}
