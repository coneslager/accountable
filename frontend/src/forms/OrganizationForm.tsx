import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { errorMessage } from '../api/client'
import { useSave } from '../api/hooks'
import { Drawer } from '../components/Drawer'
import type { Organization } from '../lib/types'
import { Field, FormShell } from './Field'
import { organizationSchema, type OrganizationValues } from './schemas'

export function OrganizationForm({
  record,
  onSubmit,
  onCancel,
}: {
  record?: Organization | null
  onSubmit: (body: Record<string, string | null>) => Promise<void>
  onCancel: () => void
}) {
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, formState } = useForm<OrganizationValues>({
    resolver: zodResolver(organizationSchema),
    mode: 'onBlur',
    defaultValues: {
      name: record?.name ?? '',
      website: record?.website ?? '',
      industry: record?.industry ?? '',
      notes: record?.notes ?? '',
    },
  })
  const { errors, isSubmitting } = formState
  const submit = handleSubmit(async (v) => {
    setError(null)
    try {
      await onSubmit({ name: v.name, website: v.website || null, industry: v.industry || null, notes: v.notes || null })
    } catch (e) {
      setError(errorMessage(e))
    }
  })
  return (
    <FormShell onSubmit={submit} onCancel={onCancel} error={error} submitting={isSubmitting}>
      <Field label="Name" error={errors.name?.message}>
        {(p) => <input className="field" {...p} {...register('name')} />}
      </Field>
      <Field label="Website" error={errors.website?.message}>
        {(p) => <input className="field" {...p} {...register('website')} />}
      </Field>
      <Field label="Industry" error={errors.industry?.message}>
        {(p) => <input className="field" {...p} {...register('industry')} />}
      </Field>
      <Field label="Notes" error={errors.notes?.message}>
        {(p) => <textarea rows={4} className="field" {...p} {...register('notes')} />}
      </Field>
    </FormShell>
  )
}

export function OrganizationDrawer({
  record,
  onClose,
  onSaved,
}: {
  record?: Organization | null
  onClose: () => void
  onSaved?: (o: Organization) => void
}) {
  const save = useSave<Record<string, string | null>, Organization>('organizations', record?.id)
  return (
    <Drawer title={record ? 'Edit organization' : 'Add organization'} onClose={onClose}>
      <OrganizationForm
        record={record}
        onCancel={onClose}
        onSubmit={async (body) => {
          const saved = await save.mutateAsync(body)
          onSaved?.(saved)
          onClose()
        }}
      />
    </Drawer>
  )
}
