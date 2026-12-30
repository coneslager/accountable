import { STAGE_COLOR, STAGE_TEXT, STATUS_TINT } from '../lib/stages'
import type { StageKey, StatusKey } from '../lib/types'
import { useAppMeta } from './MetaContext'

export function StageBadge({ stage }: { stage: StageKey }) {
  const { stageLabel } = useAppMeta()
  return (
    <span
      data-testid="stage-badge"
      className="inline-block rounded-full px-2.5 py-0.5 text-xs font-bold"
      style={{ background: STAGE_COLOR[stage], color: STAGE_TEXT[stage] }}
    >
      {stageLabel(stage)}
    </span>
  )
}

const STATUS_LABEL: Record<StatusKey, string> = { lead: 'Lead', qualified: 'Qualified', customer: 'Customer' }

export function StatusBadge({ status }: { status: StatusKey }) {
  return (
    <span
      className="inline-block rounded-full px-2.5 py-0.5 text-xs font-bold text-ink"
      style={{ background: STATUS_TINT[status] }}
    >
      {STATUS_LABEL[status]}
    </span>
  )
}

/** Midnight text on a Raspberry tint with a Raspberry dot, so colour is not the only signal. */
export function LateBadge({ label = 'Late' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-raspberry/15 py-0.5 pr-2.5 pl-2 text-[11px] font-bold text-ink">
      <i className="h-[7px] w-[7px] rounded-full bg-raspberry" />
      {label}
    </span>
  )
}
