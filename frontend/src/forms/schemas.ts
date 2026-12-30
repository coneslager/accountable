import { z } from 'zod'
import { parseDollarsToCents } from '../lib/money'
import type { Contact, StageKey } from '../lib/types'

const optional = z.string().trim()

export const organizationSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.'),
  website: optional,
  industry: optional,
  notes: optional,
})
export type OrganizationValues = z.infer<typeof organizationSchema>

export const contactSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.'),
  email: optional.refine(
    (v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
    'Enter an email like name@company.com.',
  ),
  phone: optional,
  job_title: optional,
  organization_id: z.string(),
  status: z.enum(['lead', 'qualified', 'customer']),
})
export type ContactValues = z.infer<typeof contactSchema>

export const dealSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.'),
  organization_id: z.string().min(1, 'Choose an organization.'),
  contact_id: z.string(),
  stage: z.enum(['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']),
  value: z
    .string()
    .trim()
    .refine((v) => v === '' || (parseDollarsToCents(v) ?? -1) >= 0, 'Enter an amount in dollars, like 12500.'),
  probability: z
    .string()
    .trim()
    .refine((v) => /^\d{1,3}$/.test(v) && Number(v) <= 100, 'Enter a probability from 0 to 100.'),
  close_date: z.string(),
})
export type DealValues = z.infer<typeof dealSchema>

export const activitySchema = z
  .object({
    contact_id: z.string(),
    deal_id: z.string(),
    type: z.enum(['note', 'call', 'email']),
    description: z.string().trim().min(1, 'Description is required.'),
    occurred_at: z.string().min(1, 'Choose a date and time.'),
    follow_up_date: z.string(),
    done: z.boolean(),
  })
  .refine((v) => v.contact_id || v.deal_id, {
    path: ['contact_id'],
    message: 'Choose a contact or a deal.',
    when: () => true,
  })
export type ActivityValues = z.infer<typeof activitySchema>

/** The probability a stage fills in when it is chosen (R31, R32). */
export function probabilityForStage(stage: StageKey, probabilities: Record<StageKey, number>): string {
  return String(probabilities[stage])
}

/** R31: limited to the organization's contacts if it has any, otherwise contacts with no organization. */
export function contactChoices(
  contacts: Contact[],
  organizationId: number | null,
  keepId: number | null = null,
): Contact[] {
  const kept = contacts.find((c) => c.id === keepId)
  if (organizationId === null) return kept ? [kept] : []
  const theirs = contacts.filter((c) => c.organization_id === organizationId)
  const choices = theirs.length ? theirs : contacts.filter((c) => c.organization_id === null)
  return kept && !choices.includes(kept) ? [...choices, kept] : choices
}
