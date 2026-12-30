import { useState, type ReactNode } from 'react'
import { ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { useActivities, useContact, useDeal, useOrganization, useSetDone } from '../api/hooks'
import { StageBadge, StatusBadge } from '../components/Badges'
import { DeleteDialog, type DeleteTarget } from '../components/DeleteDialog'
import { useAppMeta } from '../components/MetaContext'
import { Money } from '../components/Money'
import { QueryBoundary } from '../components/states'
import { Timeline } from '../components/Timeline'
import { ActivityDrawer } from '../forms/ActivityForm'
import { ContactDrawer } from '../forms/ContactForm'
import { DealDrawer } from '../forms/DealForm'
import { OrganizationDrawer } from '../forms/OrganizationForm'
import { formatDate } from '../lib/dates'
import type { Activity, Contact, Deal } from '../lib/types'
import { CloseDate } from './Deals'

function Crumbs({ to, label, name }: { to: string; label: string; name: string }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-2 flex items-center gap-1 text-[13px] opacity-80">
      <Link to={to} className="text-cerulean hover:underline">
        {label}
      </Link>
      <ChevronRight size={14} />
      <span>{name}</span>
    </nav>
  )
}

function Title({
  name,
  onEdit,
  onDelete,
  children,
}: {
  name: string
  onEdit: () => void
  onDelete: () => void
  children?: ReactNode
}) {
  return (
    <div className="mb-5 flex items-center justify-between gap-4">
      <h1 className="text-[28px] font-semibold tracking-[-0.01em]">{name}</h1>
      <div className="flex gap-2">
        {children}
        <button type="button" className="btn btn-secondary" onClick={onEdit}>
          <Pencil size={15} /> Edit
        </button>
        <button type="button" className="btn btn-secondary" onClick={onDelete}>
          <Trash2 size={15} /> Delete
        </button>
      </div>
    </div>
  )
}

function Summary({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="panel space-y-3 self-start">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt className="text-xs font-semibold opacity-65">{k}</dt>
          <dd className="mt-0.5 break-all">{v || <span className="muted">Not set</span>}</dd>
        </div>
      ))}
    </dl>
  )
}

function PanelTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2 flex items-center justify-between">
      <h2 className="text-[15px] font-semibold">{children}</h2>
      {action}
    </div>
  )
}

function ActivityPanel({
  filter,
  target,
  organizationId,
  title = 'Timeline',
}: {
  organizationId?: number
  filter: { contact_id?: number; deal_id?: number; organization_id?: number }
  target?: { contactId?: number; dealId?: number }
  title?: string
}) {
  const q = useActivities(filter)
  const setDone = useSetDone()
  const [editing, setEditing] = useState<Activity | 'new' | null>(null)
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)
  return (
    <section className="panel">
      <PanelTitle
        action={
          (target || organizationId !== undefined) && (
            <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>
              <Plus size={16} /> Log activity
            </button>
          )
        }
      >
        {title}
      </PanelTitle>
      {setDone.isError && (
        <p role="alert" className="mb-2 rounded-lg bg-raspberry/15 px-3 py-2">
          That change wasn't saved. {errorMessage(setDone.error)}
        </p>
      )}
      <QueryBoundary query={q} rows={3}>
        <Timeline
          activities={q.data ?? []}
          showTarget={!target}
          onEdit={setEditing}
          onAdd={target || organizationId !== undefined ? () => setEditing('new') : undefined}
          onDelete={(a) => setDeleting({ kind: 'activities', id: a.id, name: a.description })}
          onToggleDone={(a, done) => setDone.mutate({ id: a.id, done })}
          emptyText="Nothing logged yet."
        />
      </QueryBoundary>
      {editing && (
        <ActivityDrawer
          record={editing === 'new' ? null : editing}
          contactId={target?.contactId}
          dealId={target?.dealId}
          organizationId={organizationId}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && <DeleteDialog target={deleting} onClose={() => setDeleting(null)} />}
    </section>
  )
}

function DealList({ deals, empty }: { deals: Deal[]; empty: string }) {
  const { today } = useAppMeta()
  if (!deals.length) return <p className="muted py-3">{empty}</p>
  return (
    <ul>
      {deals.map((d) => (
        <li key={d.id} className="flex items-center justify-between gap-3 py-2.5">
          <div className="min-w-0">
            <Link to={`/deals/${d.id}`} className="font-semibold hover:underline">
              {d.name}
            </Link>
            <div className="text-xs opacity-70">
              {d.organization_name} ·{' '}
              <span className="num">{d.close_date ? formatDate(d.close_date, today) : 'No close date'}</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Money cents={d.value_cents} />
            <StageBadge stage={d.stage} />
          </div>
        </li>
      ))}
    </ul>
  )
}

function ContactList({ contacts }: { contacts: Contact[] }) {
  if (!contacts.length) return <p className="muted py-3">No contacts yet.</p>
  return (
    <ul>
      {contacts.map((c) => (
        <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
          <div>
            <Link to={`/contacts/${c.id}`} className="font-semibold hover:underline">
              {c.name}
            </Link>
            <div className="text-xs opacity-70">{c.job_title ?? ''}</div>
          </div>
          <StatusBadge status={c.status} />
        </li>
      ))}
    </ul>
  )
}

const Layout2 = ({ summary, children }: { summary: ReactNode; children: ReactNode }) => (
  <div className="grid grid-cols-[300px_1fr] items-start gap-4">
    {summary}
    <div className="space-y-4 min-w-0">{children}</div>
  </div>
)

export function OrganizationDetail() {
  const id = Number(useParams().id)
  const q = useOrganization(id)
  const nav = useNavigate()
  const [edit, setEdit] = useState(false)
  const [del, setDel] = useState(false)
  const [addContact, setAddContact] = useState(false)
  const [addDeal, setAddDeal] = useState(false)
  const o = q.data
  return (
    <QueryBoundary query={q}>
      {o && (
        <>
          <Crumbs to="/organizations" label="Organizations" name={o.name} />
          <Title name={o.name} onEdit={() => setEdit(true)} onDelete={() => setDel(true)} />
          <Layout2
            summary={
              <Summary
                rows={[
                  ['Industry', o.industry],
                  ['Website', o.website && <span className="num text-[13px]">{o.website}</span>],
                  ['Notes', o.notes],
                ]}
              />
            }
          >
            <section className="panel">
              <PanelTitle
                action={
                  <button type="button" className="btn btn-secondary" onClick={() => setAddContact(true)}>
                    <Plus size={16} /> Add contact
                  </button>
                }
              >
                Contacts
              </PanelTitle>
              <ContactList contacts={o.contacts} />
            </section>
            <section className="panel">
              <PanelTitle
                action={
                  <button type="button" className="btn btn-secondary" onClick={() => setAddDeal(true)}>
                    <Plus size={16} /> Add deal
                  </button>
                }
              >
                Deals
              </PanelTitle>
              <DealList deals={o.deals} empty="No deals yet." />
            </section>
            {/* Nothing to log against until there is a contact or a deal; their add buttons are above. */}
            <ActivityPanel
              filter={{ organization_id: id }}
              organizationId={o.contacts.length || o.deals.length ? id : undefined}
              title="Activity"
            />
          </Layout2>
          {edit && <OrganizationDrawer record={o} onClose={() => setEdit(false)} />}
          {addContact && <ContactDrawer defaultOrganizationId={id} onClose={() => setAddContact(false)} />}
          {addDeal && <DealDrawer defaults={{ organization_id: id }} onClose={() => setAddDeal(false)} />}
          {del && (
            <DeleteDialog
              target={{ kind: 'organizations', id, name: o.name }}
              onClose={() => setDel(false)}
              onDeleted={() => nav('/organizations')}
            />
          )}
        </>
      )}
    </QueryBoundary>
  )
}

export function ContactDetail() {
  const id = Number(useParams().id)
  const q = useContact(id)
  const nav = useNavigate()
  const [edit, setEdit] = useState(false)
  const [del, setDel] = useState(false)
  const [addDeal, setAddDeal] = useState(false)
  const c = q.data
  return (
    <QueryBoundary query={q}>
      {c && (
        <>
          <Crumbs to="/contacts" label="Contacts" name={c.name} />
          <Title name={c.name} onEdit={() => setEdit(true)} onDelete={() => setDel(true)} />
          <Layout2
            summary={
              <Summary
                rows={[
                  ['Status', <StatusBadge key="s" status={c.status} />],
                  [
                    'Organization',
                    c.organization && (
                      <Link to={`/organizations/${c.organization.id}`} className="text-cerulean hover:underline">
                        {c.organization.name}
                      </Link>
                    ),
                  ],
                  ['Job title', c.job_title],
                  ['Email', c.email && <span className="num text-[13px]">{c.email}</span>],
                  ['Phone', c.phone && <span className="num text-[13px]">{c.phone}</span>],
                ]}
              />
            }
          >
            <section className="panel">
              <PanelTitle
                action={
                  <button type="button" className="btn btn-secondary" onClick={() => setAddDeal(true)}>
                    <Plus size={16} /> Add deal
                  </button>
                }
              >
                Deals
              </PanelTitle>
              <DealList deals={c.deals} empty="No deals with this contact yet." />
            </section>
            <ActivityPanel filter={{ contact_id: id }} target={{ contactId: id }} />
          </Layout2>
          {addDeal && (
            <DealDrawer
              defaults={{ contact_id: id, organization_id: c.organization_id ?? undefined }}
              onClose={() => setAddDeal(false)}
            />
          )}
          {edit && <ContactDrawer record={c} onClose={() => setEdit(false)} />}
          {del && (
            <DeleteDialog
              target={{ kind: 'contacts', id, name: c.name }}
              onClose={() => setDel(false)}
              onDeleted={() => nav('/contacts')}
            />
          )}
        </>
      )}
    </QueryBoundary>
  )
}

export function DealDetail() {
  const id = Number(useParams().id)
  const q = useDeal(id)
  const nav = useNavigate()
  const [edit, setEdit] = useState(false)
  const [del, setDel] = useState(false)
  const d = q.data
  return (
    <QueryBoundary query={q}>
      {d && (
        <>
          <Crumbs to="/deals" label="Deals" name={d.name} />
          <Title name={d.name} onEdit={() => setEdit(true)} onDelete={() => setDel(true)} />
          <Layout2
            summary={
              <Summary
                rows={[
                  ['Stage', <StageBadge key="s" stage={d.stage} />],
                  [
                    'Organization',
                    <Link key="o" to={`/organizations/${d.organization_id}`} className="text-cerulean hover:underline">
                      {d.organization_name}
                    </Link>,
                  ],
                  [
                    'Main contact',
                    d.contact_id && (
                      <Link key="c" to={`/contacts/${d.contact_id}`} className="text-cerulean hover:underline">
                        {d.contact_name}
                      </Link>
                    ),
                  ],
                  ['Value', <Money key="v" cents={d.value_cents} />],
                  [
                    'Probability',
                    <span key="p" className="num">
                      {d.probability}%
                    </span>,
                  ],
                  ['Expected value', <Money key="e" cents={d.expected_cents} />],
                  ['Close date', <CloseDate key="cd" deal={d} />],
                ]}
              />
            }
          >
            <ActivityPanel filter={{ deal_id: id }} target={{ dealId: id }} />
          </Layout2>
          {edit && <DealDrawer record={d} onClose={() => setEdit(false)} />}
          {del && (
            <DeleteDialog
              target={{ kind: 'deals', id, name: d.name }}
              onClose={() => setDel(false)}
              onDeleted={() => nav('/deals')}
            />
          )}
        </>
      )}
    </QueryBoundary>
  )
}
