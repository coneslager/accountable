import type { ReactNode } from 'react'
import { useEffect, useId, useRef } from 'react'

export function Field({
  label,
  error,
  children,
}: {
  label: string
  error?: string
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string }) => ReactNode
}) {
  const id = useId()
  const errId = `${id}-err`
  return (
    <div className="mb-4">
      <label htmlFor={id} className="label">
        {label}
      </label>
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': error ? errId : undefined })}
      {error && (
        <p id={errId} className="mt-1 text-[13px] font-medium">
          {error}
        </p>
      )}
    </div>
  )
}

export function FormShell({
  onSubmit,
  onCancel,
  error,
  submitting,
  submitLabel = 'Save',
  children,
}: {
  onSubmit: () => void
  onCancel: () => void
  error: string | null
  submitting: boolean
  submitLabel?: string
  children: ReactNode
}) {
  const form = useRef<HTMLFormElement>(null)
  // Start in the first field, once: a form may appear after its data has loaded.
  useEffect(() => {
    form.current?.querySelector<HTMLElement>('input, select, textarea')?.focus()
  }, [])
  return (
    <form
      ref={form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
      className="flex flex-1 flex-col"
    >
      <div className="flex-1">{children}</div>
      {error && (
        <p role="alert" className="mb-3 rounded-lg bg-raspberry/15 px-3 py-2">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitLabel}
        </button>
      </div>
    </form>
  )
}
