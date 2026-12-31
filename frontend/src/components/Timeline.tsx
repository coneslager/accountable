import { ArrowRight, Check, FileText, Mail, Pencil, Phone, Plus, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatDate, formatWhen, formatWhenShort, isOverdue } from '../lib/dates'
import type { Activity, ActivityType } from '../lib/types'
import { LateBadge } from './Badges'
import { useAppMeta } from './MetaContext'

const ICON: Record<ActivityType, { icon: typeof FileText; bg: string; label: string }> = {
  note: { icon: FileText, bg: 'var(--color-activity-note)', label: 'Note' },
  call: { icon: Phone, bg: 'var(--color-activity-call)', label: 'Call' },
  email: { icon: Mail, bg: 'var(--color-activity-email)', label: 'Email' },
  stage_change: { icon: ArrowRight, bg: 'var(--color-activity-stage)', label: 'Stage change' },
}

interface Props {
  activities: Activity[]
  onEdit?: (a: Activity) => void
  onDelete?: (a: Activity) => void
  onToggleDone?: (a: Activity, done: boolean) => void
  /** Show which deal or contact each entry belongs to (recent activity). */
  showTarget?: boolean
  emptyText?: string
  /** Offered on an empty list (R6). */
  onAdd?: () => void
  /** The dashboard's one-row layout, with the time at the right. */
  compact?: boolean
}

function TargetLink({ a }: { a: Activity }) {
  const name = a.deal_name ?? a.contact_name
  if (!name) return null
  const to = a.deal_id ? `/deals/${a.deal_id}` : `/contacts/${a.contact_id}`
  return (
    <Link to={to} className="text-link hover:underline">
      {a.deal_name ? `${a.deal_name}${a.organization_name ? `, ${a.organization_name}` : ''}` : a.contact_name}
    </Link>
  )
}

type EntryProps = Pick<Props, 'onEdit' | 'onDelete' | 'onToggleDone' | 'showTarget' | 'compact'> & { a: Activity }

function FollowUpState({ a, today }: { a: Activity; today: string }) {
  const due = a.follow_up_date!
  if (a.done)
    return (
      <span className="inline-flex items-center gap-1 font-semibold text-sea-text">
        <Check size={13} /> Done
      </span>
    )
  if (isOverdue(due, today)) return <LateBadge label={`Overdue · ${formatDate(due, today)}`} />
  return <span className="num">Follow-up · {formatDate(due, today)}</span>
}

function EntryActions({ a, onEdit, onDelete }: Pick<EntryProps, 'a' | 'onEdit' | 'onDelete'>) {
  const edit = a.type === 'stage_change' ? undefined : onEdit
  if (!edit && !onDelete) return null
  return (
    <div className="flex gap-0.5">
      {edit && (
        <button
          type="button"
          className="rounded-lg p-1.5 hover:bg-inset"
          aria-label={`Edit ${a.description}`}
          onClick={() => edit(a)}
        >
          <Pencil size={14} />
        </button>
      )}
      {onDelete && (
        <button
          type="button"
          className="rounded-lg p-1.5 hover:bg-inset"
          aria-label={`Delete ${a.description}`}
          onClick={() => onDelete(a)}
        >
          <Trash2 size={14} />
        </button>
      )}
    </div>
  )
}

/** The line under the description: what the entry belongs to, and when it happened. */
function EntryMeta({ a, showTarget, compact }: Pick<EntryProps, 'a' | 'showTarget' | 'compact'>) {
  const { today } = useAppMeta()
  if (compact) return <div className="text-xs">{showTarget && <TargetLink a={a} />}</div>
  return (
    <div className="text-xs opacity-(--fade-meta)">
      {showTarget && (
        <>
          <TargetLink a={a} />
          <span> · </span>
        </>
      )}
      <span className="num">{formatWhen(a.occurred_at, today)}</span>
    </div>
  )
}

function Entry({ a, onEdit, onDelete, onToggleDone, showTarget, compact }: EntryProps) {
  const { today } = useAppMeta()
  const { icon: Icon, bg, label } = ICON[a.type]
  return (
    <li
      className={`grid grid-cols-[30px_1fr_auto] gap-3 ${compact ? 'items-center py-[9px]' : 'items-start py-2.5'}`}
      data-testid="timeline-entry"
    >
      <span
        className="grid h-[30px] w-[30px] place-items-center rounded-[9px]"
        style={{ background: bg }}
        title={label}
      >
        <Icon size={15} strokeWidth={2} aria-label={label} />
      </span>
      <div className="min-w-0">
        <div className={`font-semibold break-words ${compact ? 'text-[13px]' : ''}`}>{a.description}</div>
        <EntryMeta a={a} showTarget={showTarget} compact={compact} />
        {a.follow_up_date && onToggleDone && (
          <div className="mt-1.5 flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              className="h-[18px] w-[18px] accent-sea"
              checked={a.done}
              onChange={(e) => onToggleDone(a, e.target.checked)}
              aria-label={`Mark done: ${a.description}`}
            />
            <FollowUpState a={a} today={today} />
          </div>
        )}
      </div>
      {compact && <span className="num text-[11px] whitespace-nowrap">{formatWhenShort(a.occurred_at, today)}</span>}
      <EntryActions a={a} onEdit={onEdit} onDelete={onDelete} />
    </li>
  )
}

export function Timeline({ activities, emptyText = 'Nothing logged yet.', onAdd, ...entry }: Props) {
  if (!activities.length)
    return (
      <div className="py-4">
        <p className="muted">{emptyText}</p>
        {onAdd && (
          <button type="button" className="btn btn-secondary mt-3" onClick={onAdd}>
            <Plus size={16} /> Log activity
          </button>
        )}
      </div>
    )
  return (
    <ul className="divide-y-0" aria-label="Timeline">
      {activities.map((a) => (
        <Entry key={a.id} a={a} {...entry} />
      ))}
    </ul>
  )
}
