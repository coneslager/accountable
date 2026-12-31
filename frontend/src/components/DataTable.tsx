import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table'
import { ArrowDown, ArrowUp, MoreHorizontal, Pencil, Search, Trash2 } from 'lucide-react'
import { EmptyState } from './states'

export interface Column<T> {
  id: string
  header: string
  cell: (row: T) => ReactNode
  /** Makes the heading sortable. Return a number or a string. */
  sortValue?: (row: T) => string | number | null | undefined
  align?: 'right'
}

interface Props<T> {
  data: T[]
  columns: Column<T>[]
  rowKey: (row: T) => number | string
  rowLabel: (row: T) => string
  searchText: (row: T) => string
  searchPlaceholder: string
  empty: { message: string; actionLabel: string; onAction: () => void }
  onRowClick?: (row: T) => void
  onEdit?: (row: T) => void
  onDelete?: (row: T) => void
  toolbarLeft?: ReactNode
  actions?: ReactNode
  initialSort?: SortingState
}

function RowMenu({ label, onEdit, onDelete }: { label: string; onEdit?: () => void; onDelete?: () => void }) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState({ top: 0, right: 0 })
  const ref = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      const t = e.target as Node
      if (!ref.current?.contains(t) && !menuRef.current?.contains(t)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    const shut = () => setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    window.addEventListener('resize', shut)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
      window.removeEventListener('resize', shut)
    }
  }, [open])
  const toggle = () => {
    // The menu is drawn on the page itself, so a short table panel never clips it.
    const r = ref.current?.getBoundingClientRect()
    if (r) setPos({ top: r.bottom + window.scrollY + 4, right: document.documentElement.clientWidth - r.right })
    setOpen(!open)
  }
  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        className="rounded-lg p-1.5 hover:bg-inset"
        aria-label={`Actions for ${label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
      >
        <MoreHorizontal size={18} />
      </button>
      {open &&
        createPortal(
          <div
            role="menu"
            ref={menuRef}
            style={{ top: pos.top, right: pos.right }}
            className="absolute z-30 w-36 rounded-xl bg-panel p-1.5 shadow-[0_8px_28px_var(--color-shadow-menu)]"
          >
            {onEdit && (
              <button
                role="menuitem"
                type="button"
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left hover:bg-inset"
                onClick={() => {
                  setOpen(false)
                  onEdit()
                }}
              >
                <Pencil size={15} /> Edit
              </button>
            )}
            {onDelete && (
              <button
                role="menuitem"
                type="button"
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left hover:bg-inset"
                onClick={() => {
                  setOpen(false)
                  onDelete()
                }}
              >
                <Trash2 size={15} /> Delete
              </button>
            )}
          </div>,
          document.body,
        )}
    </div>
  )
}

export function DataTable<T>({
  data,
  columns,
  rowKey,
  rowLabel,
  searchText,
  searchPlaceholder,
  empty,
  onRowClick,
  onEdit,
  onDelete,
  toolbarLeft,
  actions,
  initialSort = [],
}: Props<T>) {
  const [sorting, setSorting] = useState<SortingState>(initialSort)
  const [query, setQuery] = useState('')

  const defs = useMemo<ColumnDef<T>[]>(
    () =>
      columns.map((c) => ({
        id: c.id,
        header: c.header,
        accessorFn: (row) => (c.sortValue ? c.sortValue(row) : undefined),
        enableSorting: !!c.sortValue,
        sortDescFirst: false,
        sortUndefined: 'last',
        sortingFn: (a, b, id) => {
          const x = a.getValue<string | number | null | undefined>(id)
          const y = b.getValue<string | number | null | undefined>(id)
          if (typeof x === 'string' && typeof y === 'string')
            return x.localeCompare(y, 'en', { sensitivity: 'base', numeric: true })
          return Number(x ?? 0) - Number(y ?? 0)
        },
        cell: (ctx) => c.cell(ctx.row.original),
        meta: { align: c.align },
      })),
    [columns],
  )

  const table = useReactTable({
    data,
    columns: defs,
    state: { sorting, globalFilter: query },
    onSortingChange: setSorting,
    onGlobalFilterChange: setQuery,
    globalFilterFn: (row, _id, value: string) => {
      const hay = searchText(row.original).toLowerCase()
      return String(value)
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean)
        .every((w) => hay.includes(w))
    },
    enableSortingRemoval: false,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })

  const rows = table.getRowModel().rows
  const hasActions = !!(onEdit || onDelete)

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="relative block w-72">
          <span className="sr-only">Search</span>
          <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 opacity-60" />
          <input
            type="search"
            className="field !bg-panel pl-9"
            placeholder={searchPlaceholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {toolbarLeft}
        <div className="ml-auto flex items-center gap-3">{actions}</div>
      </div>
      <div className="panel !p-0 overflow-x-auto" data-testid="table-panel">
        {data.length === 0 ? (
          <EmptyState message={empty.message} actionLabel={empty.actionLabel} onAction={empty.onAction} />
        ) : (
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr>
                {table.getHeaderGroups()[0].headers.map((h) => {
                  const sorted = h.column.getIsSorted()
                  const right = (h.column.columnDef.meta as { align?: string } | undefined)?.align === 'right'
                  return (
                    <th
                      key={h.id}
                      scope="col"
                      aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                      className={`px-4 py-3 text-xs font-semibold whitespace-nowrap ${right ? 'text-right' : ''}`}
                    >
                      {h.column.getCanSort() ? (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 font-semibold"
                          onClick={h.column.getToggleSortingHandler()}
                        >
                          {flexRender(h.column.columnDef.header, h.getContext())}
                          {sorted === 'asc' && <ArrowUp size={13} aria-hidden />}
                          {sorted === 'desc' && <ArrowDown size={13} aria-hidden />}
                        </button>
                      ) : (
                        flexRender(h.column.columnDef.header, h.getContext())
                      )}
                    </th>
                  )
                })}
                {hasActions && <th className="w-10" aria-label="Actions" />}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={rowKey(row.original)}
                  className={`group odd:bg-panel even:bg-inset/50 hover:bg-sea/10 ${onRowClick ? 'cursor-pointer' : ''}`}
                  onClick={(e) => {
                    // Links, the row menu and its button do their own thing.
                    if (!(e.target as Element).closest('a, button, [role="menu"]')) onRowClick?.(row.original)
                  }}
                >
                  {row.getVisibleCells().map((cell) => {
                    const right = (cell.column.columnDef.meta as { align?: string } | undefined)?.align === 'right'
                    return (
                      <td key={cell.id} className={`px-2.5 py-3 align-middle ${right ? 'text-right' : ''}`}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    )
                  })}
                  {hasActions && (
                    <td className="px-1 text-right">
                      <RowMenu
                        label={rowLabel(row.original)}
                        onEdit={onEdit && (() => onEdit(row.original))}
                        onDelete={onDelete && (() => onDelete(row.original))}
                      />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {data.length > 0 && rows.length === 0 && (
          <p className="px-6 py-10 text-center" data-testid="no-matches">
            No matches for “{query}”.
          </p>
        )}
      </div>
    </div>
  )
}
