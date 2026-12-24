import { formatMoney } from './money'
import type { DeleteImpact } from './types'

const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`

/** The sentences for a delete confirmation (R5, Deleting table). */
export function impactLines(impact: DeleteImpact): string[] {
  const lines: string[] = []
  if (impact.kind === 'organization') {
    const also: string[] = []
    if (impact.deals) also.push(plural(impact.deals, 'deal'))
    if (impact.activities) also.push(plural(impact.activities, 'activity', 'activities'))
    if (also.length) lines.push(`This also deletes ${also.join(' and ')}.`)
    if (impact.contacts_unlinked)
      lines.push(
        `${plural(impact.contacts_unlinked, 'contact')} ${impact.contacts_unlinked === 1 ? 'stays' : 'stay'}, with no organization.`,
      )
    if (impact.won_deals) {
      const n = impact.won_deals
      lines.push(
        `${n} of the deals ${n === 1 ? 'is' : 'are'} won, worth ${formatMoney(impact.won_value_cents ?? 0)}. Deleting ${n === 1 ? 'it' : 'them'} lowers revenue won in earlier months.`,
      )
    }
  } else if (impact.kind === 'contact') {
    if (impact.activities) lines.push(`This also deletes ${plural(impact.activities, 'activity', 'activities')}.`)
    if (impact.deals_unlinked)
      lines.push(
        `${plural(impact.deals_unlinked, 'deal')} ${impact.deals_unlinked === 1 ? 'stays' : 'stay'}, with no main contact.`,
      )
  } else if (impact.kind === 'deal') {
    if (impact.activities) lines.push(`This also deletes ${plural(impact.activities, 'activity', 'activities')}.`)
  }
  if (!lines.length) lines.push('Nothing else is linked to it.')
  return lines
}
