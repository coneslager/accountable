import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { errorMessage } from '../api/client'
import { useSave } from '../api/hooks'
import { Drawer } from '../components/Drawer'
import { localInputToIso, nowLocalInput, toLocalInput } from '../lib/dates'
import type { Activity } from '../lib/types'
import { Field, FormShell } from './Field'
import { activitySchema, type ActivityValues } from './schemas'

type Body = Record<string, string | number | boolean | null>

export function ActivityForm({ record, onSubmit, onCancel }: { record?: Activity | null; onSubmit: (body: Body) => Promise<void>; onCancel: () => void }) {
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, formState } = useForm<ActivityValues>({
    resolver: zodResolver(activitySchema),
    mode: 'onBlur',
    defaultValues: {
      type: (record?.type as 'note' | 'call' | 'email') ?? 'note',
      description: record?.description ?? '',
      occurred_at: record ? toLocalInput(record.occurred_at) : nowLocalInput(),
      follow_up_date: record?.follow_up_date ?? '',
      done: record?.done ?? false,
    },
  })
  const { errors, isSubmitting } = formState
  const submit = handleSubmit(async (v) => {
    setError(null)
    try {
      await onSubmit({
        type: v.type,
        description: v.description,
        occurred_at: localInputToIso(v.occurred_at),
        follow_up_date: v.follow_up_date || null,
        done: v.follow_up_date ? v.done : false,
      })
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
      <Field label="Description" error={errors.description?.message}>{(p) => <textarea rows={4} className="field" {...p} {...register('description')} />}</Field>
      <Field label="Date and time" error={errors.occurred_at?.message}>{(p) => <input type="datetime-local" className="field" {...p} {...register('occurred_at')} />}</Field>
      <Field label="Follow-up date" error={errors.follow_up_date?.message}>{(p) => <input type="date" className="field" {...p} {...register('follow_up_date')} />}</Field>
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
  onClose,
}: {
  record?: Activity | null
  contactId?: number
  dealId?: number
  onClose: () => void
}) {
  const save = useSave<Body, Activity>('activities', record?.id)
  return (
    <Drawer title={record ? 'Edit activity' : 'Log activity'} onClose={onClose}>
      <ActivityForm
        record={record}
        onCancel={onClose}
        onSubmit={async (body) => {
          await save.mutateAsync(record ? body : { ...body, contact_id: contactId ?? null, deal_id: dealId ?? null })
          onClose()
        }}
      />
    </Drawer>
  )
}
