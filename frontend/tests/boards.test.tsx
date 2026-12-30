import type { DropResult } from '@hello-pangea/dnd'
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { dashboard, fakeApi, renderAt } from './fake-api'

// The real board, keeping hold of its drop handler.
const board = vi.hoisted(() => ({}) as { drop: (result: DropResult) => unknown })
vi.mock('@hello-pangea/dnd', async (original) => {
  const dnd = await original<typeof import('@hello-pangea/dnd')>()
  const DragDropContext: typeof dnd.DragDropContext = (props) => {
    board.drop = (result) => props.onDragEnd(result, { announce: () => {} })
    return <dnd.DragDropContext {...props} />
  }
  return { ...dnd, DragDropContext }
})

afterEach(() => vi.unstubAllGlobals())

const button = (name: string | RegExp) => screen.getByRole('button', { name })

describe('dashboard', () => {
  it('shows the figures and ticks off a follow-up', async () => {
    const writes = fakeApi()
    renderAt('/dashboard')
    expect(await screen.findByTestId('kpi-revenue')).toHaveTextContent('US$9,000')
    expect(screen.getByText(/Sales this month are ahead of November/)).toBeInTheDocument()
    expect(screen.getByText('2 more than November')).toBeInTheDocument()
    expect(screen.getByTestId('funnel-new')).toHaveTextContent('2 deals')
    await userEvent.click(screen.getAllByRole('checkbox', { name: /Mark done/ })[0])
    await waitFor(() => expect(writes[0]).toMatchObject({ path: '/activities/1', body: { done: true } }))
  })
  it('says when ticking off fails', async () => {
    fakeApi({ 'PATCH /activities/1': new Error('Disk full.') })
    renderAt('/dashboard')
    await userEvent.click((await screen.findAllByRole('checkbox', { name: /Mark done/ }))[0])
    expect(await screen.findByRole('alert')).toHaveTextContent('Not marked done. Disk full.')
  })
  it('compares with a better or an equal month, and offers to add when empty', async () => {
    const kpis = { ...dashboard.kpis, revenue_won_cents: 400000, deals_won: 1 }
    fakeApi({ 'GET /dashboard': { ...dashboard, kpis, follow_ups: [], overdue_count: 0, recent_activity: [] } })
    renderAt('/dashboard')
    expect(await screen.findByText(/level with November/)).toBeInTheDocument()
    expect(screen.getAllByText('Same as November')).toHaveLength(2)
    await userEvent.click(button('Add follow-up'))
    expect(screen.getByRole('dialog', { name: 'Log activity' })).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    await userEvent.click(button('Log activity'))
    expect(screen.getByRole('dialog', { name: 'Log activity' })).toBeInTheDocument()
  })
})

describe('pipeline', () => {
  const card = () => screen.findByRole('button', { name: 'Rollout, Acme' })
  // jsdom has no layout, so a drag can't be acted out (Playwright does that). This hands the board a drop.
  const drop = async (stage: string, index = 0) => {
    await card()
    await act(() =>
      board.drop({
        draggableId: '1',
        source: { droppableId: 'proposal', index: 0 },
        destination: { droppableId: stage, index },
      } as DropResult),
    )
  }

  it('adds a deal from the page or a column and opens a card', async () => {
    fakeApi()
    renderAt('/pipeline')
    expect(await screen.findByTestId('open-count')).toHaveTextContent('1')
    await userEvent.click(button('Add deal to Qualified'))
    await waitFor(() => expect(screen.getByLabelText('Stage')).toHaveValue('qualified'))
    await userEvent.keyboard('{Escape}')
    await userEvent.click(button('Add deal'))
    await waitFor(() => expect(screen.getByLabelText('Stage')).toHaveValue('new'))
    await userEvent.keyboard('{Escape}')
    fireEvent.keyDown(await card(), { key: 'Enter', keyCode: 13 })
    expect(await screen.findByRole('heading', { level: 1, name: 'Rollout' })).toBeInTheDocument()
  })
  it('opens a card on a click', async () => {
    fakeApi()
    renderAt('/pipeline')
    await userEvent.click(await card())
    expect(await screen.findByRole('heading', { level: 1, name: 'Rollout' })).toBeInTheDocument()
  })
  it('saves a move, and ignores a card put back where it was', async () => {
    const writes = fakeApi()
    renderAt('/pipeline')
    await drop('proposal')
    expect(writes).toEqual([])
    await drop('negotiation')
    expect(writes).toEqual([{ method: 'POST', path: '/deals/1/move', body: { stage: 'negotiation', index: 0 } }])
  })
  it('says when a move is not saved', async () => {
    fakeApi({ 'POST /deals/1/move': new Error('Locked.') })
    renderAt('/pipeline')
    await drop('negotiation')
    expect(await screen.findByRole('alert')).toHaveTextContent('the card is back where it was. Locked.')
  })
})
