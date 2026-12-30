import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { errorMessage } from '../api/client'
import { useContacts, useDeals, useSave } from '../api/hooks'
import { Drawer } from '../components/Drawer'
import { QueryBoundary } from '../components/states'
import { localInputToIso, nowLocalInput, toLocalInput } from '../lib/dates'
import type { Activity, Contact, Deal } from '../lib/types'
import { Field, FormShell } from './Field'
import { activitySchema, type ActivityValues } from './schemas'

type Body = Record<string, string | number | boolean | null>

function activityDefaults(record?: Activity | null, contactId?: number, dealId?: number): ActivityValues {
  if (!record)
    return {
      contact_id: String(contactId ?? ''),
      deal_id: String(dealId ?? ''),
      type: 'note',
      description: '',
      occurred_at: nowLocalInput(),
      follow_up_date: '',
      done: false,
    }
  return {
    contact_id: String(record.contact_id ?? ''),
    deal_id: String(record.deal_id ?? ''),
    type: record.type as ActivityValues['type'],
    description: record.description,
    occurred_at: toLocalInput(record.occurred_at),
    follow_up_date: record.follow_up_date ?? '',
    done: record.done,
  }
}

function activityBody(v: ActivityValues): Body {
  return {
    type: v.type,
    description: v.description,
    occurred_at: localInputToIso(v.occurred_at),
    follow_up_date: v.follow_up_date || null,
    done: v.follow_up_date ? v.done : false,
    contact_id: v.contact_id ? Number(v.contact_id) : null,
    deal_id: v.deal_id ? Number(v.deal_id) : null,
  }
}

export function ActivityForm({
  record,
  contactId,
  dealId,
  contacts,
  deals,
  onSubmit,
  onCancel,
}: {
  record?: Activity | null
  contactId?: number
  dealId?: number
  contacts: Contact[]
  deals: Deal[]
  onSubmit: (body: Body) => Promise<void>
  onCancel: () => void
}) {
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, formState } = useForm<ActivityValues>({
    resolver: zodResolver(activitySchema),
    mode: 'onBlur',
    defaultValues: activityDefaults(record, contactId, dealId),
  })
  const { errors, isSubmitting } = formState
  const submit = handleSubmit(async (v) => {
    setError(null)
    try {
      await onSubmit(activityBody(v))
    } catch (e) {
      setError(errorMessage(e))
    }
  })
  return (
    <FormShell onSubmit={submit} onCancel={onCancel} error={error} submitting={isSubmitting}>
      <Field label="Type" error={errors.type?.message}>
        {(p) => (
          <select className="field" {...p} {...register('type')}>
            <option value="note">Note</option>
            <option value="call">Call</option>
            <option value="email">Email</option>
          </select>
        )}
      </Field>
      <Field label="Description" error={errors.description?.message}>
        {(p) => <textarea rows={4} className="field" {...p} {...register('description')} />}
      </Field>
      <Field label="Contact" error={errors.contact_id?.message}>
        {(p) => (
          <select className="field" {...p} {...register('contact_id')}>
            <option value="">No contact</option>
            {contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Deal" error={errors.deal_id?.message}>
        {(p) => (
          <select className="field" {...p} {...register('deal_id')}>
            <option value="">No deal</option>
            {deals.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}, {d.organization_name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Date and time" error={errors.occurred_at?.message}>
        {(p) => <input type="datetime-local" className="field" {...p} {...register('occurred_at')} />}
      </Field>
      <Field label="Follow-up date" error={errors.follow_up_date?.message}>
        {(p) => <input type="date" className="field" {...p} {...register('follow_up_date')} />}
      </Field>
      {record && (
        <label className="mb-4 flex items-center gap-2">
          <input type="checkbox" className="h-[18px] w-[18px] accent-sea" {...register('done')} />
          Follow-up is done
        </label>
      )}
    </FormShell>
  )
}

export function ActivityDrawer({
  record,
  contactId,
  dealId,
  organizationId,
  onClose,
}: {
  record?: Activity | null
  contactId?: number
  dealId?: number
  /** Limits a new activity's choices to one organization's contacts and deals. */
  organizationId?: number
  onClose: () => void
}) {
  const save = useSave<Body, Activity>('activities', record?.id)
  const contacts = useContacts()
  const deals = useDeals()
  // An existing activity keeps the full lists, so a link it already has is never dropped.
  const ours = <T extends { organization_id: number | null }>(rows: T[]) =>
    record || organizationId === undefined ? rows : rows.filter((r) => r.organization_id === organizationId)
  return (
    <Drawer title={record ? 'Edit activity' : 'Log activity'} onClose={onClose}>
      <QueryBoundary query={contacts.data ? deals : contacts} rows={5}>
        <ActivityForm
          record={record}
          contactId={contactId}
          dealId={dealId}
          contacts={ours(contacts.data ?? [])}
          deals={ours(deals.data ?? [])}
          onCancel={onClose}
          onSubmit={async (body) => {
            await save.mutateAsync(body)
            onClose()
          }}
        />
      </QueryBoundary>
    </Drawer>
  )
}
