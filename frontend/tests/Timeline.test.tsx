import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Timeline } from '../src/components/Timeline'
import type { Activity } from '../src/lib/types'
import { renderWithApp } from './test-utils'

const act = (id: number, over: Partial<Activity>): Activity => ({
  id,
  type: 'note',
  description: `Entry ${id}`,
  occurred_at: new Date(2026, 11, 20, 10, 0).toISOString(),
  contact_id: 1,
  deal_id: null,
  contact_name: 'Pat',
  deal_name: null,
  organization_name: null,
  follow_up_date: null,
  done: false,
  ...over,
})

describe('Timeline', () => {
  it('lists entries in the order given, which is newest first from the API', () => {
    renderWithApp(<Timeline activities={[act(3, {}), act(2, {}), act(1, {})]} />)
    const entries = screen.getAllByTestId('timeline-entry')
    expect(entries.map((e) => within(e).getByText(/Entry/).textContent)).toEqual(['Entry 3', 'Entry 2', 'Entry 1'])
  })
  it('shows the follow-up with a done control that reports changes', async () => {
    const onToggleDone = vi.fn()
    renderWithApp(<Timeline activities={[act(1, { follow_up_date: '2026-12-28' })]} onToggleDone={onToggleDone} />)
    expect(screen.getByText(/Follow-up · 28 Dec/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Mark done: Entry 1' }))
    expect(onToggleDone).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }), true)
  })
  it('marks an overdue follow-up with the word Overdue', () => {
    renderWithApp(<Timeline activities={[act(1, { follow_up_date: '2026-12-19' })]} onToggleDone={() => {}} />)
    expect(screen.getByText('Overdue · 19 Dec')).toBeInTheDocument()
  })
  it('shows Done for a finished follow-up', () => {
    renderWithApp(
      <Timeline activities={[act(1, { follow_up_date: '2026-12-19', done: true })]} onToggleDone={() => {}} />,
    )
    expect(screen.getByText('Done')).toBeInTheDocument()
    expect(screen.getByRole('checkbox')).toBeChecked()
  })
  it('lets a note be edited and deleted', async () => {
    const onEdit = vi.fn(),
      onDelete = vi.fn()
    renderWithApp(<Timeline activities={[act(1, {})]} onEdit={onEdit} onDelete={onDelete} />)
    await userEvent.click(screen.getByRole('button', { name: 'Edit Entry 1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete Entry 1' }))
    expect(onEdit).toHaveBeenCalledOnce()
    expect(onDelete).toHaveBeenCalledOnce()
  })
  it('has no edit on a stage-change entry, but it can be deleted', () => {
    renderWithApp(
      <Timeline
        activities={[act(1, { type: 'stage_change', description: 'Moved from New to Qualified' })]}
        onEdit={() => {}}
        onDelete={() => {}}
      />,
    )
    expect(screen.queryByRole('button', { name: /Edit/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Delete/ })).toBeInTheDocument()
  })
  it('says when there is nothing', () => {
    renderWithApp(<Timeline activities={[]} emptyText="Nothing logged yet." />)
    expect(screen.getByText('Nothing logged yet.')).toBeInTheDocument()
  })
})
