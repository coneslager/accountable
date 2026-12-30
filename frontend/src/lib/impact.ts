import { formatMoney } from './money'
import type { DeleteImpact } from './types'

const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`

const stays = (n: number) => (n === 1 ? 'stays' : 'stay')

function alsoDeletes(parts: string[]): string[] {
  return parts.length ? [`This also deletes ${parts.join(' and ')}.`] : []
}

function activityParts(impact: DeleteImpact): string[] {
  return impact.activities ? [plural(impact.activities, 'activity', 'activities')] : []
}

function wonLine(n: number, cents: number): string {
  const [are, them] = n === 1 ? ['is', 'it'] : ['are', 'them']
  return `${n} of the deals ${are} won, worth ${formatMoney(cents)}. Deleting ${them} lowers revenue won in earlier months.`
}

function organizationLines(impact: DeleteImpact): string[] {
  const deals = impact.deals ? [plural(impact.deals, 'deal')] : []
  const lines = alsoDeletes([...deals, ...activityParts(impact)])
  const contacts = impact.contacts_unlinked
  if (contacts) lines.push(`${plural(contacts, 'contact')} ${stays(contacts)}, with no organization.`)
  if (impact.won_deals) lines.push(wonLine(impact.won_deals, impact.won_value_cents ?? 0))
  return lines
}

function contactLines(impact: DeleteImpact): string[] {
  const lines = alsoDeletes(activityParts(impact))
  const deals = impact.deals_unlinked
  if (deals) lines.push(`${plural(deals, 'deal')} ${stays(deals)}, with no main contact.`)
  return lines
}

const LINES = {
  organization: organizationLines,
  contact: contactLines,
  deal: (impact: DeleteImpact) => alsoDeletes(activityParts(impact)),
}

/** The sentences for a delete confirmation (R5, Deleting table). */
export function impactLines(impact: DeleteImpact): string[] {
  const lines = LINES[impact.kind](impact)
  return lines.length ? lines : ['Nothing else is linked to it.']
}
