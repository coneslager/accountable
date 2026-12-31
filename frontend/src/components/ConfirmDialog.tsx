import { useEffect } from 'react'

export interface ConfirmDialogProps {
  title: string
  lines: string[]
  confirmLabel?: string
  busy?: boolean
  loading?: boolean
  /** Stops the confirm button, for when what will be deleted isn't known. */
  blocked?: boolean
  error?: string | null
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  title,
  lines,
  confirmLabel = 'Delete',
  busy,
  loading,
  blocked,
  error,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onCancel])

  return (
    <div className="fixed inset-0 z-50 grid place-items-center">
      <div className="absolute inset-0 bg-scrim/40" onClick={onCancel} aria-hidden />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="relative w-[440px] max-w-[92vw] rounded-[14px] bg-panel p-6 shadow-[0_20px_50px_var(--color-shadow-dialog)]"
      >
        <h2 id="confirm-title" className="mb-3 text-lg font-semibold">
          {title}
        </h2>
        <div className="mb-5 space-y-2" aria-live="polite">
          {loading ? <p className="muted">Checking what is linked…</p> : lines.map((l) => <p key={l}>{l}</p>)}
        </div>
        {error && (
          <p role="alert" className="mb-4 rounded-lg bg-raspberry/15 px-3 py-2">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={busy || loading || blocked}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
