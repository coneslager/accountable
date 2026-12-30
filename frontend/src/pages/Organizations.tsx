import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useOrganizations } from '../api/hooks'
import { DataTable, type Column } from '../components/DataTable'
import { DeleteDialog, type DeleteTarget } from '../components/DeleteDialog'
import { Money } from '../components/Money'
import { PageHeader } from '../components/PageHeader'
import { QueryBoundary } from '../components/states'
import { OrganizationDrawer } from '../forms/OrganizationForm'
import type { Organization } from '../lib/types'

export function Organizations() {
  const q = useOrganizations()
  const nav = useNavigate()
  const [editing, setEditing] = useState<Organization | 'new' | null>(null)
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)

  const columns = useMemo<Column<Organization>[]>(
    () => [
      {
        id: 'name',
        header: 'Name',
        sortValue: (o) => o.name,
        cell: (o) => (
          <Link
            to={`/organizations/${o.id}`}
            className="font-semibold hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            {o.name}
          </Link>
        ),
      },
      { id: 'industry', header: 'Industry', sortValue: (o) => o.industry ?? '', cell: (o) => o.industry ?? '' },
      {
        id: 'website',
        header: 'Website',
        sortValue: (o) => o.website ?? '',
        cell: (o) => <span className="num text-xs break-all">{o.website ?? ''}</span>,
      },
      {
        id: 'contacts',
        header: 'Contacts',
        align: 'right',
        sortValue: (o) => o.contact_count ?? 0,
        cell: (o) => <span className="num">{o.contact_count ?? 0}</span>,
      },
      {
        id: 'deals',
        header: 'Open deals',
        align: 'right',
        sortValue: (o) => o.open_deal_count ?? 0,
        cell: (o) => <span className="num">{o.open_deal_count ?? 0}</span>,
      },
      {
        id: 'value',
        header: 'Open value',
        align: 'right',
        sortValue: (o) => o.open_value_cents ?? 0,
        cell: (o) => <Money cents={o.open_value_cents ?? 0} />,
      },
    ],
    [],
  )

  return (
    <>
      <PageHeader title="Organizations" />
      <QueryBoundary query={q}>
        <DataTable
          data={q.data ?? []}
          columns={columns}
          rowKey={(o) => o.id}
          rowLabel={(o) => o.name}
          searchText={(o) => `${o.name} ${o.industry ?? ''} ${o.website ?? ''}`}
          searchPlaceholder="Search organizations"
          empty={{
            message: 'No organizations yet. Add one to get started.',
            actionLabel: 'Add organization',
            onAction: () => setEditing('new'),
          }}
          onRowClick={(o) => nav(`/organizations/${o.id}`)}
          onEdit={setEditing}
          onDelete={(o) => setDeleting({ kind: 'organizations', id: o.id, name: o.name })}
          initialSort={[{ id: 'name', desc: false }]}
          actions={
            <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>
              <Plus size={16} /> Add organization
            </button>
          }
        />
      </QueryBoundary>
      {editing && <OrganizationDrawer record={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {deleting && <DeleteDialog target={deleting} onClose={() => setDeleting(null)} />}
    </>
  )
}
