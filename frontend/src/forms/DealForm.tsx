import { useEffect, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { errorMessage } from '../api/client'
import { useContacts, useOrganizations, useSave } from '../api/hooks'
import { Drawer } from '../components/Drawer'
import { useAppMeta } from '../components/MetaContext'
import { QueryBoundary } from '../components/states'
import { centsToDollarsText, parseDollarsToCents } from '../lib/money'
import type { Contact, Deal, Organization, StageKey } from '../lib/types'
import { Field, FormShell } from './Field'
import { contactChoices, dealSchema, probabilityForStage, type DealValues } from './schemas'

type Body = Record<string, string | number | null>

const isClosed = (stage: StageKey) => stage === 'won' || stage === 'lost'

interface Defaults {
  stage?: StageKey
  organization_id?: number
  contact_id?: number
}

function newDealValues(defaults: Defaults, probabilities: Record<StageKey, number>, today: string): DealValues {
  const stage = defaults.stage ?? 'new'
  return {
    name: '',
    organization_id: String(defaults.organization_id ?? ''),
    contact_id: String(defaults.contact_id ?? ''),
    stage,
    value: '',
    probability: probabilityForStage(stage, probabilities),
    close_date: isClosed(stage) ? today : '',
  }
}

function savedDealValues(record: Deal, today: string): DealValues {
  return {
    name: record.name,
    organization_id: String(record.organization_id),
    contact_id: String(record.contact_id ?? ''),
    stage: record.stage,
    value: centsToDollarsText(record.value_cents),
    probability: String(record.probability),
    close_date: record.close_date ?? (isClosed(record.stage) ? today : ''),
  }
}

/**
 * The contact to offer even if they aren't at the chosen organization. The deal's own contact stays on offer
 * if they have since changed organization. A new deal started from a contact with no organization can keep
 * them for any organization.
 */
function keptContactId(orgId: string, contacts: Contact[], record?: Deal | null, defaults?: Defaults): number | null {
  if (record) return orgId === String(record.organization_id) ? record.contact_id : null
  const offered = contacts.find((c) => c.id === defaults?.contact_id)
  if (!offered) return null
  return offered.organization_id === null || String(offered.organization_id) === orgId ? offered.id : null
}

/**
 * The close date to put in the form when a stage is chosen, or null to leave it alone. `filled` is the date the
 * form last filled in by itself: a date that was typed is never undone.
 */
function closeDateFor(
  stage: StageKey,
  record: Deal | null | undefined,
  current: string,
  filled: string | null,
  today: string,
): { date: string; filled: string | null } | null {
  const back = record?.stage === stage
  if (isClosed(stage) && !back) return { date: today, filled: today }
  const saved = record?.close_date ?? ''
  // Reopening a Won or Lost deal brings back the date it had before it was closed.
  const reopening = record && isClosed(record.stage) && !isClosed(stage)
  if (reopening && (current === saved || current === filled)) {
    const date = record.reopen_close_date ?? ''
    return { date, filled: date }
  }
  return current === filled ? { date: saved, filled: null } : null
}

function dealBody(v: DealValues): Body {
  return {
    name: v.name,
    organization_id: Number(v.organization_id),
    contact_id: v.contact_id ? Number(v.contact_id) : null,
    stage: v.stage,
    value_cents: v.value ? (parseDollarsToCents(v.value) ?? 0) : 0,
    probability: Number(v.probability),
    close_date: v.close_date || null,
  }
}

export function DealForm({
  record,
  defaults,
  organizations,
  contacts,
  onSubmit,
  onCancel,
}: {
  record?: Deal | null
  defaults?: Defaults
  organizations: Organization[]
  contacts: Contact[]
  onSubmit: (body: Body) => Promise<void>
  onCancel: () => void
}) {
  const { meta, probabilities, today } = useAppMeta()
  const [error, setError] = useState<string | null>(null)
  const initial = record ? savedDealValues(record, today) : newDealValues(defaults ?? {}, probabilities, today)
  const { register, handleSubmit, formState, control, setValue, getValues } = useForm<DealValues>({
    resolver: zodResolver(dealSchema),
    mode: 'onBlur',
    defaultValues: initial,
  })
  const { errors, isSubmitting } = formState
  const orgId = useWatch({ control, name: 'organization_id' })
  const kept = keptContactId(orgId, contacts, record, defaults)
  const choices = contactChoices(contacts, orgId ? Number(orgId) : null, kept)

  // The close date this form last filled in by itself.
  const filled = useRef<string | null>(!record && isClosed(initial.stage) ? today : null)

  // A new stage brings its probability, and closing dates the deal today. Going back restores the saved figures.
  const stageChosen = (stage: StageKey) => {
    const probability = record?.stage === stage ? String(record.probability) : probabilityForStage(stage, probabilities)
    setValue('probability', probability, { shouldValidate: true })
    const next = closeDateFor(stage, record, getValues('close_date'), filled.current, today)
    if (!next) return
    setValue('close_date', next.date)
    filled.current = next.filled
  }

  // When the organization changes, drop a contact who isn't one of its choices.
  useEffect(() => {
    const current = getValues('contact_id')
    if (current && !choices.some((c) => String(c.id) === current)) setValue('contact_id', '')
  }, [choices, getValues, setValue])

  const stageField = register('stage')
  const submit = handleSubmit(async (v) => {
    setError(null)
    try {
      await onSubmit(dealBody(v))
    } catch (e) {
      setError(errorMessage(e))
    }
  })

  return (
    <FormShell onSubmit={submit} onCancel={onCancel} error={error} submitting={isSubmitting}>
      <Field label="Name" error={errors.name?.message}>
        {(p) => <input className="field" {...p} {...register('name')} />}
      </Field>
      <Field label="Organization" error={errors.organization_id?.message}>
        {(p) => (
          <select className="field" {...p} {...register('organization_id')}>
            <option value="">Choose an organization</option>
            {organizations.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Main contact" error={errors.contact_id?.message}>
        {(p) => (
          <select className="field" {...p} {...register('contact_id')}>
            <option value="">No main contact</option>
            {choices.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Stage" error={errors.stage?.message}>
        {(p) => (
          <select
            className="field"
            {...p}
            {...stageField}
            onChange={(e) => {
              stageField.onChange(e)
              stageChosen(e.target.value as StageKey)
            }}
          >
            {meta.stages.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        )}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Value (US$)" error={errors.value?.message}>
          {(p) => <input inputMode="decimal" className="field num" placeholder="12500" {...p} {...register('value')} />}
        </Field>
        <Field label="Probability (%)" error={errors.probability?.message}>
          {(p) => <input inputMode="numeric" className="field num" {...p} {...register('probability')} />}
        </Field>
      </div>
      <Field label="Close date" error={errors.close_date?.message}>
        {(p) => <input type="date" className="field" {...p} {...register('close_date')} />}
      </Field>
    </FormShell>
  )
}

export function DealDrawer({
  record,
  defaults,
  onClose,
  onSaved,
}: {
  record?: Deal | null
  defaults?: Defaults
  onClose: () => void
  onSaved?: (d: Deal) => void
}) {
  const orgs = useOrganizations()
  const contacts = useContacts()
  const save = useSave<Body, Deal>('deals', record?.id)
  return (
    <Drawer title={record ? 'Edit deal' : 'Add deal'} onClose={onClose}>
      <QueryBoundary query={orgs.data ? contacts : orgs} rows={5}>
        <DealForm
          record={record}
          defaults={defaults}
          organizations={orgs.data ?? []}
          contacts={contacts.data ?? []}
          onCancel={onClose}
          onSubmit={async (body) => {
            const saved = await save.mutateAsync(body)
            onSaved?.(saved)
            onClose()
          }}
        />
      </QueryBoundary>
    </Drawer>
  )
}
