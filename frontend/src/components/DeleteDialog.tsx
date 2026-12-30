import { useState } from 'react'
import { errorMessage } from '../api/client'
import { useDelete, useDeleteImpact } from '../api/hooks'
import { impactLines } from '../lib/impact'
import type { DeleteKind } from '../lib/types'
import { ConfirmDialog } from './ConfirmDialog'

export interface DeleteTarget {
  kind: DeleteKind
  id: number
  name: string
}

/** Asks first, with the counts from the server, then deletes. */
export function DeleteDialog({
  target,
  onClose,
  onDeleted,
}: {
  target: DeleteTarget
  onClose: () => void
  onDeleted?: () => void
}) {
  const impact = useDeleteImpact(target.kind, target.id)
  const del = useDelete(target.kind)
  const [error, setError] = useState<string | null>(null)
  const isActivity = target.kind === 'activities'

  const confirm = async () => {
    setError(null)
    try {
      await del.mutateAsync(target.id)
      onClose()
      onDeleted?.()
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  const lines = isActivity
    ? ['This removes the activity from the timeline.']
    : impact.data
      ? impactLines(impact.data)
      : impact.isError
        ? [
            `Couldn't check what is linked, so nothing can be deleted yet. Close this and try again. ${errorMessage(impact.error)}`,
          ]
        : []

  return (
    <ConfirmDialog
      title={isActivity ? 'Delete this activity?' : `Delete ${target.name}?`}
      lines={lines}
      loading={!isActivity && impact.isPending}
      blocked={!isActivity && !impact.data}
      busy={del.isPending}
      error={error}
      onConfirm={confirm}
      onCancel={onClose}
    />
  )
}
