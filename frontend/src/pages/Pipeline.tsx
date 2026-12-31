import { useState } from 'react'
import { DragDropContext, Draggable, Droppable, type DropResult } from '@hello-pangea/dnd'
import { useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { optimisticMove } from '../api/optimisticMove'
import { useMoveDeal, usePipeline, useRefreshAll } from '../api/hooks'
import { LateBadge } from '../components/Badges'
import { useAppMeta } from '../components/MetaContext'
import { Money } from '../components/Money'
import { PageHeader } from '../components/PageHeader'
import { QueryBoundary } from '../components/states'
import { DealDrawer } from '../forms/DealForm'
import { boardTotals } from '../lib/boardTotals'
import { formatDate } from '../lib/dates'
import { STAGE_COLOR, STAGE_TEXT, STAGE_TINT } from '../lib/stages'
import type { Deal, StageKey } from '../lib/types'

function Card({ deal, index }: { deal: Deal; index: number }) {
  const nav = useNavigate()
  const { today } = useAppMeta()
  return (
    <Draggable draggableId={String(deal.id)} index={index}>
      {(provided, snapshot) => {
        const base = provided.draggableProps.style
        const style =
          snapshot.isDragging && !snapshot.isDropAnimating && base?.transform
            ? { ...base, transform: `${base.transform} rotate(2.2deg)` }
            : base
        return (
          <div
            ref={provided.innerRef}
            {...provided.draggableProps}
            {...provided.dragHandleProps}
            role="button"
            tabIndex={0}
            style={style}
            data-testid="deal-card"
            data-deal-id={deal.id}
            aria-label={`${deal.name}, ${deal.organization_name}`}
            onClick={() => nav(`/deals/${deal.id}`)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') nav(`/deals/${deal.id}`)
            }}
            className={`mb-[9px] cursor-grab rounded-[10px] bg-panel p-3 ${snapshot.isDragging ? 'shadow-[0_14px_28px_var(--color-shadow-drag)]' : ''}`}
          >
            <div className="text-[13.5px] leading-tight font-semibold">{deal.name}</div>
            <div className="mt-0.5 mb-[9px] text-xs opacity-70">{deal.organization_name}</div>
            <div className="flex items-center justify-between text-xs">
              <Money cents={deal.value_cents} className="font-semibold" />
              <span className="num">{deal.probability}%</span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-1.5 text-[11px]">
              <span className={`num ${deal.is_late ? 'font-semibold' : 'opacity-65'}`}>
                {deal.close_date ? formatDate(deal.close_date, today) : 'No close date'}
              </span>
              {deal.is_late && <LateBadge />}
            </div>
          </div>
        )
      }}
    </Draggable>
  )
}

export function Pipeline() {
  const q = usePipeline()
  const qc = useQueryClient()
  const move = useMoveDeal()
  const refresh = useRefreshAll()
  const { probabilities, stageLabel } = useAppMeta()
  const [adding, setAdding] = useState<StageKey | 'any' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const onDragEnd = async (r: DropResult) => {
    const { destination, source } = r
    if (!destination) return
    if (destination.droppableId === source.droppableId && destination.index === source.index) return
    setError(null)
    const message = await optimisticMove(
      qc,
      { dealId: Number(r.draggableId), stage: destination.droppableId as StageKey, index: destination.index },
      probabilities,
      (m) => move.mutateAsync(m),
    )
    if (message) setError(message)
    refresh()
  }

  const columns = q.data?.columns ?? []
  const t = boardTotals(columns)

  return (
    <>
      <PageHeader title="Pipeline" />
      <QueryBoundary query={q} rows={8}>
        <div className="flex items-end gap-10">
          <div>
            <small className="block text-xs opacity-65">Open value</small>
            <b className="num text-[28px] font-semibold" data-testid="open-value">
              <Money cents={t.openValue} />
            </b>
          </div>
          <div>
            <small className="block text-xs opacity-65">Expected revenue</small>
            <b className="num text-[28px] font-semibold" data-testid="expected-revenue">
              <Money cents={t.expected} />
            </b>
          </div>
          <div>
            <small className="block text-xs opacity-65">Open deals</small>
            <b className="num text-[28px] font-semibold" data-testid="open-count">
              {t.openCount}
            </b>
          </div>
          <button
            type="button"
            className="btn btn-primary ml-auto rounded-[10px] py-2.5"
            onClick={() => setAdding('any')}
          >
            <Plus size={17} /> Add deal
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-3 rounded-lg bg-raspberry/15 px-3 py-2">
            {error}
          </p>
        )}
        <div
          className="mt-3 mb-2 flex h-10 gap-[3px] overflow-hidden rounded-xl"
          aria-label="Value by stage"
          role="img"
        >
          {t.columns
            .filter((c) => c.value > 0)
            .map((c) => (
              <div
                key={c.stage}
                className="flex items-center overflow-hidden px-3 text-xs font-bold whitespace-nowrap"
                style={{ flex: c.value, background: STAGE_COLOR[c.stage], color: STAGE_TEXT[c.stage] }}
              >
                {stageLabel(c.stage)}
              </div>
            ))}
        </div>
        <p className="mb-4 text-xs opacity-70">Value by stage, all deals</p>
        <div className="overflow-x-auto pb-2">
          <DragDropContext onDragEnd={onDragEnd}>
            <div className="grid min-w-[960px] grid-cols-6 items-start gap-3">
              {columns.map((col) => {
                const ct = t.columns.find((c) => c.stage === col.stage)!
                return (
                  <section
                    key={col.stage}
                    className="rounded-2xl p-3"
                    style={{ background: STAGE_TINT[col.stage] }}
                    aria-label={`${col.label} column`}
                    data-testid={`column-${col.stage}`}
                  >
                    <div className="px-1 pt-0.5 pb-3">
                      <div className="flex items-center justify-between text-sm font-bold">
                        <span>{col.label}</span>
                        <em className="num font-semibold not-italic opacity-70" data-testid={`count-${col.stage}`}>
                          {ct.count}
                        </em>
                      </div>
                      <div className="num mt-1 text-[11.5px] leading-normal opacity-85">
                        <div data-testid={`value-${col.stage}`}>
                          <Money cents={ct.value} />
                        </div>
                        {ct.expected !== null && (
                          <div data-testid={`expected-${col.stage}`}>
                            Exp. <Money cents={ct.expected} />
                          </div>
                        )}
                      </div>
                    </div>
                    <Droppable droppableId={col.stage}>
                      {(provided) => (
                        <div ref={provided.innerRef} {...provided.droppableProps} className="min-h-12">
                          {col.deals.map((d, i) => (
                            <Card key={d.id} deal={d} index={i} />
                          ))}
                          {provided.placeholder}
                        </div>
                      )}
                    </Droppable>
                    <button
                      type="button"
                      className="flex w-full items-center gap-1.5 rounded-lg px-1 py-2 text-[12.5px] font-semibold opacity-80 hover:bg-panel/50"
                      onClick={() => setAdding(col.stage)}
                      aria-label={`Add deal to ${col.label}`}
                    >
                      <Plus size={15} /> Add deal
                    </button>
                  </section>
                )
              })}
            </div>
          </DragDropContext>
        </div>
      </QueryBoundary>
      {adding && (
        <DealDrawer defaults={adding === 'any' ? undefined : { stage: adding }} onClose={() => setAdding(null)} />
      )}
    </>
  )
}
