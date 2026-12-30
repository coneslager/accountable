import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useDeals } from '../api/hooks'
import { LateBadge, StageBadge } from '../components/Badges'
import { DataTable, type Column } from '../components/DataTable'
import { DeleteDialog, type DeleteTarget } from '../components/DeleteDialog'
import { useAppMeta } from '../components/MetaContext'
import { Money } from '../components/Money'
import { PageHeader } from '../components/PageHeader'
import { QueryBoundary } from '../components/states'
import { DealDrawer } from '../forms/DealForm'
import { formatDate } from '../lib/dates'
import { STAGE_ORDER } from '../lib/stages'
import type { Deal } from '../lib/types'

export function CloseDate({ deal }: { deal: Pick<Deal, 'close_date' | 'is_late'> }) {
  const { today } = useAppMeta()
  if (!deal.close_date) return <span className="muted">None</span>
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className={`num whitespace-nowrap ${deal.is_late ? 'font-semibold' : ''}`}>
        {formatDate(deal.close_date, today)}
      </span>
      {deal.is_late && <LateBadge />}
    </span>
  )
}

export function Deals() {
  const q = useDeals()
  const nav = useNavigate()
  const [editing, setEditing] = useState<Deal | 'new' | null>(null)
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)

  const columns = useMemo<Column<Deal>[]>(
    () => [
      {
        id: 'name',
        header: 'Name',
        sortValue: (d) => d.name,
        cell: (d) => (
          <Link to={`/deals/${d.id}`} className="font-semibold hover:underline" onClick={(e) => e.stopPropagation()}>
            {d.name}
          </Link>
        ),
      },
      {
        id: 'organization',
        header: 'Organization',
        sortValue: (d) => d.organization_name,
        cell: (d) => (
          <Link
            to={`/organizations/${d.organization_id}`}
            className="text-cerulean hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            {d.organization_name}
          </Link>
        ),
      },
      {
        id: 'contact',
        header: 'Main contact',
        sortValue: (d) => d.contact_name ?? '',
        cell: (d) => d.contact_name ?? <span className="muted">None</span>,
      },
      {
        id: 'stage',
        header: 'Stage',
        sortValue: (d) => STAGE_ORDER.indexOf(d.stage),
        cell: (d) => <StageBadge stage={d.stage} />,
      },
      {
        id: 'value',
        header: 'Value',
        align: 'right',
        sortValue: (d) => d.value_cents,
        cell: (d) => <Money cents={d.value_cents} />,
      },
      {
        id: 'probability',
        header: 'Probability',
        align: 'right',
        sortValue: (d) => d.probability,
        cell: (d) => <span className="num">{d.probability}%</span>,
      },
      {
        id: 'expected',
        header: 'Expected',
        align: 'right',
        sortValue: (d) => d.expected_cents,
        cell: (d) => <Money cents={d.expected_cents} />,
      },
      { id: 'close', header: 'Close date', sortValue: (d) => d.close_date ?? '', cell: (d) => <CloseDate deal={d} /> },
    ],
    [],
  )

  return (
    <>
      <PageHeader title="Deals" />
      <QueryBoundary query={q}>
        <DataTable
          data={q.data ?? []}
          columns={columns}
          rowKey={(d) => d.id}
          rowLabel={(d) => d.name}
          searchText={(d) => `${d.name} ${d.organization_name} ${d.contact_name ?? ''}`}
          searchPlaceholder="Search deals"
          empty={{
            message: 'No deals yet. Add one to start your pipeline.',
            actionLabel: 'Add deal',
            onAction: () => setEditing('new'),
          }}
          onRowClick={(d) => nav(`/deals/${d.id}`)}
          onEdit={setEditing}
          onDelete={(d) => setDeleting({ kind: 'deals', id: d.id, name: d.name })}
          initialSort={[{ id: 'name', desc: false }]}
          actions={
            <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>
              <Plus size={16} /> Add deal
            </button>
          }
        />
      </QueryBoundary>
      {editing && <DealDrawer record={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {deleting && <DeleteDialog target={deleting} onClose={() => setDeleting(null)} />}
    </>
  )
}
