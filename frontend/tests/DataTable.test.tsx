import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DataTable, type Column } from '../src/components/DataTable'

interface Row {
  id: number
  name: string
  city: string
  amount: number
}
const rows: Row[] = [
  { id: 1, name: 'Bravo', city: 'Leeds', amount: 300 },
  { id: 2, name: 'alpha', city: 'York', amount: 100 },
  { id: 3, name: 'Charlie', city: 'Bath', amount: 200 },
]
const columns: Column<Row>[] = [
  { id: 'name', header: 'Name', sortValue: (r) => r.name, cell: (r) => r.name },
  { id: 'city', header: 'City', sortValue: (r) => r.city, cell: (r) => r.city },
  { id: 'amount', header: 'Amount', align: 'right', sortValue: (r) => r.amount, cell: (r) => String(r.amount) },
]

function setup(data = rows, onAction = vi.fn()) {
  render(
    <DataTable
      data={data}
      columns={columns}
      rowKey={(r) => r.id}
      rowLabel={(r) => r.name}
      searchText={(r) => `${r.name} ${r.city}`}
      searchPlaceholder="Search things"
      empty={{ message: 'No things yet. Add one.', actionLabel: 'Add thing', onAction }}
      onEdit={() => {}}
      onDelete={() => {}}
    />,
  )
  return onAction
}

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((r) => within(r).getAllByRole('cell')[0].textContent)

describe('DataTable', () => {
  it('search matches the columns it is given', async () => {
    setup()
    await userEvent.type(screen.getByPlaceholderText('Search things'), 'yor')
    expect(names()).toEqual(['alpha'])
    await userEvent.clear(screen.getByPlaceholderText('Search things'))
    await userEvent.type(screen.getByPlaceholderText('Search things'), 'a')
    expect(names()).toHaveLength(3)
  })
  it('search needs every word to match, in any order', async () => {
    setup()
    await userEvent.type(screen.getByPlaceholderText('Search things'), 'leeds bravo')
    expect(names()).toEqual(['Bravo'])
  })
  it('says when nothing matches', async () => {
    setup()
    await userEvent.type(screen.getByPlaceholderText('Search things'), 'zzz')
    expect(screen.getByTestId('no-matches')).toHaveTextContent('No matches for “zzz”.')
  })
  it('click-to-sort toggles ascending and descending', async () => {
    setup()
    const heading = screen.getByRole('button', { name: 'Name' })
    await userEvent.click(heading)
    expect(names()).toEqual(['alpha', 'Bravo', 'Charlie'])
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'ascending')
    await userEvent.click(heading)
    expect(names()).toEqual(['Charlie', 'Bravo', 'alpha'])
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'descending')
    await userEvent.click(heading)
    expect(names()).toEqual(['alpha', 'Bravo', 'Charlie'])
  })
  it('sorts numbers as numbers', async () => {
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'Amount' }))
    expect(names()).toEqual(['alpha', 'Charlie', 'Bravo'])
  })
  it('the empty state shows the add action', async () => {
    const onAction = setup([])
    expect(screen.getByText('No things yet. Add one.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Add thing/ }))
    expect(onAction).toHaveBeenCalledOnce()
  })
  it('has a row menu with Edit and Delete', async () => {
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Bravo' }))
    expect(screen.getByRole('menuitem', { name: /Edit/ })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: /Delete/ })).toBeInTheDocument()
  })
})
