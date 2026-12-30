import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { errorMessage } from '../api/client'
import { useOrganizations, useSave } from '../api/hooks'
import { Drawer } from '../components/Drawer'
import { QueryBoundary } from '../components/states'
import type { Contact } from '../lib/types'
import { Field, FormShell } from './Field'
import { contactSchema, type ContactValues } from './schemas'

type Body = Record<string, string | number | null>

function contactDefaults(record?: Contact | null, organizationId?: number): ContactValues {
  if (!record)
    return {
      name: '',
      email: '',
      phone: '',
      job_title: '',
      organization_id: String(organizationId ?? ''),
      status: 'lead',
    }
  return {
    name: record.name,
    email: record.email ?? '',
    phone: record.phone ?? '',
    job_title: record.job_title ?? '',
    organization_id: String(record.organization_id ?? organizationId ?? ''),
    status: record.status,
  }
}

function contactBody(v: ContactValues): Body {
  return {
    name: v.name,
    email: v.email || null,
    phone: v.phone || null,
    job_title: v.job_title || null,
    organization_id: v.organization_id ? Number(v.organization_id) : null,
    status: v.status,
  }
}

export function ContactForm({
  record,
  defaultOrganizationId,
  onSubmit,
  onCancel,
}: {
  record?: Contact | null
  defaultOrganizationId?: number
  onSubmit: (body: Body) => Promise<void>
  onCancel: () => void
}) {
  const orgs = useOrganizations()
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, formState } = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    mode: 'onBlur',
    defaultValues: contactDefaults(record, defaultOrganizationId),
  })
  const { errors, isSubmitting } = formState
  const submit = handleSubmit(async (v) => {
    setError(null)
    try {
      await onSubmit(contactBody(v))
    } catch (e) {
      setError(errorMessage(e))
    }
  })
  return (
    <FormShell onSubmit={submit} onCancel={onCancel} error={error} submitting={isSubmitting}>
      <Field label="Name" error={errors.name?.message}>
        {(p) => <input className="field" {...p} {...register('name')} />}
      </Field>
      <Field label="Email" error={errors.email?.message}>
        {(p) => <input type="email" className="field" {...p} {...register('email')} />}
      </Field>
      <Field label="Phone" error={errors.phone?.message}>
        {(p) => <input className="field" {...p} {...register('phone')} />}
      </Field>
      <Field label="Job title" error={errors.job_title?.message}>
        {(p) => <input className="field" {...p} {...register('job_title')} />}
      </Field>
      <Field label="Organization" error={errors.organization_id?.message}>
        {(p) => (
          <select className="field" {...p} {...register('organization_id')}>
            <option value="">No organization</option>
            {orgs.data?.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Status" error={errors.status?.message}>
        {(p) => (
          <select className="field" {...p} {...register('status')}>
            <option value="lead">Lead</option>
            <option value="qualified">Qualified</option>
            <option value="customer">Customer</option>
          </select>
        )}
      </Field>
    </FormShell>
  )
}

export function ContactDrawer({
  record,
  defaultOrganizationId,
  onClose,
  onSaved,
}: {
  record?: Contact | null
  defaultOrganizationId?: number
  onClose: () => void
  onSaved?: (c: Contact) => void
}) {
  const save = useSave<Body, Contact>('contacts', record?.id)
  // The form needs the organizations before it opens, or the select can't show the contact's own.
  const orgs = useOrganizations()
  return (
    <Drawer title={record ? 'Edit contact' : 'Add contact'} onClose={onClose}>
      <QueryBoundary query={orgs} rows={5}>
        <ContactForm
          record={record}
          defaultOrganizationId={defaultOrganizationId}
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
