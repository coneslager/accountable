import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useContacts } from '../api/hooks'
import { StatusBadge } from '../components/Badges'
import { DataTable, type Column } from '../components/DataTable'
import { DeleteDialog, type DeleteTarget } from '../components/DeleteDialog'
import { PageHeader } from '../components/PageHeader'
import { QueryBoundary } from '../components/states'
import { ContactDrawer } from '../forms/ContactForm'
import type { Contact, StatusKey } from '../lib/types'

const TABS: { key: StatusKey | 'all'; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'lead', label: 'Lead' },
  { key: 'qualified', label: 'Qualified' },
  { key: 'customer', label: 'Customer' },
]

export function Contacts() {
  const q = useContacts()
  const nav = useNavigate()
  const [filter, setFilter] = useState<StatusKey | 'all'>('all')
  const [editing, setEditing] = useState<Contact | 'new' | null>(null)
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)

  const all = q.data ?? []
  const counts = (key: StatusKey | 'all') => (key === 'all' ? all.length : all.filter((c) => c.status === key).length)
  const shown = filter === 'all' ? all : all.filter((c) => c.status === filter)

  const columns = useMemo<Column<Contact>[]>(
    () => [
      {
        id: 'name',
        header: 'Name',
        sortValue: (c) => c.name,
        cell: (c) => (
          <Link to={`/contacts/${c.id}`} className="font-semibold hover:underline" onClick={(e) => e.stopPropagation()}>
            {c.name}
          </Link>
        ),
      },
      {
        id: 'organization',
        header: 'Organization',
        sortValue: (c) => c.organization_name ?? '',
        cell: (c) =>
          c.organization_id ? (
            <Link
              to={`/organizations/${c.organization_id}`}
              className="text-cerulean hover:underline"
              onClick={(e) => e.stopPropagation()}
            >
              {c.organization_name}
            </Link>
          ) : (
            <span className="muted">None</span>
          ),
      },
      { id: 'job_title', header: 'Job title', sortValue: (c) => c.job_title ?? '', cell: (c) => c.job_title ?? '' },
      {
        id: 'email',
        header: 'Email',
        sortValue: (c) => c.email ?? '',
        cell: (c) => <span className="num text-xs break-all">{c.email ?? ''}</span>,
      },
      {
        id: 'phone',
        header: 'Phone',
        sortValue: (c) => c.phone ?? '',
        cell: (c) => <span className="num text-xs">{c.phone ?? ''}</span>,
      },
      { id: 'status', header: 'Status', sortValue: (c) => c.status, cell: (c) => <StatusBadge status={c.status} /> },
    ],
    [],
  )

  return (
    <>
      <PageHeader title="Contacts" />
      <QueryBoundary query={q}>
        <DataTable
          data={shown}
          columns={columns}
          rowKey={(c) => c.id}
          rowLabel={(c) => c.name}
          searchText={(c) =>
            `${c.name} ${c.email ?? ''} ${c.phone ?? ''} ${c.job_title ?? ''} ${c.organization_name ?? ''}`
          }
          searchPlaceholder="Search contacts"
          empty={{
            message:
              filter === 'all'
                ? 'No contacts yet. Add one to get started.'
                : `No ${filter} contacts. Add one to get started.`,
            actionLabel: 'Add contact',
            onAction: () => setEditing('new'),
          }}
          onRowClick={(c) => nav(`/contacts/${c.id}`)}
          onEdit={setEditing}
          onDelete={(c) => setDeleting({ kind: 'contacts', id: c.id, name: c.name })}
          initialSort={[{ id: 'name', desc: false }]}
          toolbarLeft={
            <div role="tablist" aria-label="Filter by status" className="flex gap-1 rounded-[10px] bg-white p-1">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  role="tab"
                  type="button"
                  aria-selected={filter === t.key}
                  onClick={() => setFilter(t.key)}
                  className={`rounded-lg px-3 py-1.5 font-medium ${filter === t.key ? 'bg-sea/25 font-bold' : 'hover:bg-page'}`}
                >
                  {t.label} <span className="num text-xs opacity-70">{counts(t.key)}</span>
                </button>
              ))}
            </div>
          }
          actions={
            <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>
              <Plus size={16} /> Add contact
            </button>
          }
        />
      </QueryBoundary>
      {editing && <ContactDrawer record={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {deleting && <DeleteDialog target={deleting} onClose={() => setDeleting(null)} />}
    </>
  )
}
