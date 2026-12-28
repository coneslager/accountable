import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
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

export function DealForm({
  record,
  defaults,
  organizations,
  contacts,
  onSubmit,
  onCancel,
}: {
  record?: Deal | null
  defaults?: { stage?: StageKey; organization_id?: number; contact_id?: number }
  organizations: Organization[]
  contacts: Contact[]
  onSubmit: (body: Body) => Promise<void>
  onCancel: () => void
}) {
  const { meta, probabilities, today } = useAppMeta()
  const [error, setError] = useState<string | null>(null)
  const startStage = record?.stage ?? defaults?.stage ?? 'new'
  const { register, handleSubmit, formState, watch, setValue, getValues } = useForm<DealValues>({
    resolver: zodResolver(dealSchema),
    mode: 'onBlur',
    defaultValues: {
      name: record?.name ?? '',
      organization_id: String(record?.organization_id ?? defaults?.organization_id ?? ''),
      contact_id: String(record?.contact_id ?? defaults?.contact_id ?? ''),
      stage: startStage,
      value: record ? centsToDollarsText(record.value_cents) : '',
      probability: record ? String(record.probability) : probabilityForStage(startStage, probabilities),
      close_date: record?.close_date ?? (isClosed(startStage) ? today : ''),
    },
  })
  const { errors, isSubmitting } = formState
  const orgId = watch('organization_id')
  // The deal's own contact stays on offer, even if they have since changed organization.
  // A new deal started from a contact with no organization can keep them for any organization.
  const offered = contacts.find((c) => c.id === defaults?.contact_id)
  const kept = record
    ? orgId === String(record.organization_id) ? record.contact_id : null
    : offered && (offered.organization_id === null || String(offered.organization_id) === orgId) ? offered.id : null
  const choices = contactChoices(contacts, orgId ? Number(orgId) : null, kept)

  // The close date this form last filled in by itself. A date that was typed is never undone.
  const filled = useRef<string | null>(!record && isClosed(startStage) ? today : null)

  // A new stage brings its probability, and closing dates the deal today. Going back restores the saved figures.
  const stageChosen = (stage: StageKey) => {
    const back = record?.stage === stage
    setValue('probability', back ? String(record.probability) : probabilityForStage(stage, probabilities), { shouldValidate: true })
    const saved = record?.close_date ?? ''
    const current = getValues('close_date')
    const fill = (date: string) => {
      setValue('close_date', date)
      filled.current = date
    }
    if (isClosed(stage) && !back) fill(today)
    // Reopening a Won or Lost deal brings back the date it had before it was closed.
    else if (record && isClosed(record.stage) && !isClosed(stage) && (current === saved || current === filled.current))
      fill(record.reopen_close_date ?? '')
    else if (current === filled.current) {
      setValue('close_date', saved)
      filled.current = null
    }
  }

  // When the organization changes, drop a contact who isn't one of its choices.
  useEffect(() => {
    const current = getValues('contact_id')
    if (current && !choices.some((c) => String(c.id) === current)) setValue('contact_id', '')
  }, [orgId, contacts]) // eslint-disable-line react-hooks/exhaustive-deps

  const stageField = register('stage')
  const submit = handleSubmit(async (v) => {
    setError(null)
    try {
      await onSubmit({
        name: v.name,
        organization_id: Number(v.organization_id),
        contact_id: v.contact_id ? Number(v.contact_id) : null,
        stage: v.stage,
        value_cents: v.value ? (parseDollarsToCents(v.value) ?? 0) : 0,
        probability: Number(v.probability),
        close_date: v.close_date || null,
      })
    } catch (e) {
      setError(errorMessage(e))
    }
  })

  return (
    <FormShell onSubmit={submit} onCancel={onCancel} error={error} submitting={isSubmitting}>
      <Field label="Name" error={errors.name?.message}>{(p) => <input className="field" {...p} {...register('name')} />}</Field>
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
        <Field label="Value (US$)" error={errors.value?.message}>{(p) => <input inputMode="decimal" className="field num" placeholder="12500" {...p} {...register('value')} />}</Field>
        <Field label="Probability (%)" error={errors.probability?.message}>{(p) => <input inputMode="numeric" className="field num" {...p} {...register('probability')} />}</Field>
      </div>
      <Field label="Close date" error={errors.close_date?.message}>{(p) => <input type="date" className="field" {...p} {...register('close_date')} />}</Field>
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
  defaults?: { stage?: StageKey; organization_id?: number; contact_id?: number }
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
