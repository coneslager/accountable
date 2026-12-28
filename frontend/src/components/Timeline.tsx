import { ArrowRight, Check, FileText, Mail, Pencil, Phone, Plus, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatDate, formatWhen, formatWhenShort, isOverdue } from '../lib/dates'
import type { Activity, ActivityType } from '../lib/types'
import { LateBadge } from './Badges'
import { useAppMeta } from './MetaContext'

const ICON: Record<ActivityType, { icon: typeof FileText; bg: string; label: string }> = {
  note: { icon: FileText, bg: 'rgba(247,140,107,.3)', label: 'Note' },
  call: { icon: Phone, bg: 'rgba(6,214,160,.25)', label: 'Call' },
  email: { icon: Mail, bg: 'rgba(17,138,178,.18)', label: 'Email' },
  stage_change: { icon: ArrowRight, bg: 'rgba(255,193,69,.4)', label: 'Stage change' },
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
    <Link to={to} className="text-cerulean hover:underline">
      {a.deal_name ? `${a.deal_name}${a.organization_name ? `, ${a.organization_name}` : ''}` : a.contact_name}
    </Link>
  )
}

export function Timeline({ activities, onEdit, onDelete, onToggleDone, showTarget, emptyText = 'Nothing logged yet.', onAdd, compact }: Props) {
  const { today } = useAppMeta()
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
      {activities.map((a) => {
        const { icon: Icon, bg, label } = ICON[a.type]
        const canEdit = a.type !== 'stage_change' && onEdit
        return (
          <li key={a.id} className={`grid grid-cols-[30px_1fr_auto] gap-3 ${compact ? 'items-center py-[9px]' : 'items-start py-2.5'}`} data-testid="timeline-entry">
            <span className="grid h-[30px] w-[30px] place-items-center rounded-[9px]" style={{ background: bg }} title={label}>
              <Icon size={15} strokeWidth={2} aria-label={label} />
            </span>
            <div className="min-w-0">
              <div className={`font-semibold break-words ${compact ? 'text-[13px]' : ''}`}>{a.description}</div>
              <div className={compact ? 'text-xs' : 'text-xs opacity-70'}>
                {showTarget && <TargetLink a={a} />}
                {showTarget && !compact && <span> · </span>}
                {!compact && <span className="num">{formatWhen(a.occurred_at, today)}</span>}
              </div>
              {a.follow_up_date && onToggleDone && (
                <div className="mt-1.5 flex items-center gap-2 text-xs">
                  {onToggleDone && (
                    <input
                      type="checkbox"
                      className="h-[18px] w-[18px] accent-sea"
                      checked={a.done}
                      onChange={(e) => onToggleDone(a, e.target.checked)}
                      aria-label={`Mark done: ${a.description}`}
                    />
                  )}
                  {a.done ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-sea-text">
                      <Check size={13} /> Done
                    </span>
                  ) : isOverdue(a.follow_up_date, today) ? (
                    <LateBadge label={`Overdue · ${formatDate(a.follow_up_date, today)}`} />
                  ) : (
                    <span className="num">Follow-up · {formatDate(a.follow_up_date, today)}</span>
                  )}
                </div>
              )}
            </div>
            {compact && <span className="num text-[11px] whitespace-nowrap">{formatWhenShort(a.occurred_at, today)}</span>}
            {(canEdit || onDelete) && (
              <div className="flex gap-0.5">
                {canEdit && (
                  <button type="button" className="rounded-lg p-1.5 hover:bg-page" aria-label={`Edit ${a.description}`} onClick={() => onEdit!(a)}>
                    <Pencil size={14} />
                  </button>
                )}
                {onDelete && (
                  <button type="button" className="rounded-lg p-1.5 hover:bg-page" aria-label={`Delete ${a.description}`} onClick={() => onDelete(a)}>
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
