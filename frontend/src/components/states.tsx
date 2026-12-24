import type { ReactNode } from 'react'
import { Plus } from 'lucide-react'

export function EmptyState({ message, actionLabel, onAction }: { message: string; actionLabel?: string; onAction?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center" data-testid="empty-state">
      <p className="text-[15px]">{message}</p>
      {actionLabel && onAction && (
        <button type="button" className="btn btn-primary" onClick={onAction}>
          <Plus size={16} />
          {actionLabel}
        </button>
      )}
    </div>
  )
}

export function ErrorPanel({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="panel flex flex-col items-start gap-3" role="alert">
      <h2 className="text-[15px] font-semibold">Something went wrong</h2>
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="btn btn-secondary" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  )
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-track ${className}`} aria-hidden />
}

export function LoadingPanel({ rows = 6 }: { rows?: number }) {
  return (
    <div className="panel space-y-3" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-8" />
      ))}
    </div>
  )
}

/** Shows a skeleton while loading and an error panel with a retry if the API can't be reached. */
export function QueryBoundary({
  query,
  children,
  rows,
}: {
  query: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown }
  children: ReactNode
  rows?: number
}) {
  if (query.isError)
    return <ErrorPanel message={query.error instanceof Error ? query.error.message : 'Try again.'} onRetry={() => query.refetch()} />
  if (query.isPending) return <LoadingPanel rows={rows} />
  return <>{children}</>
}
