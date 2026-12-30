import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fakeApi, renderAt } from './fake-api'

afterEach(() => vi.unstubAllGlobals())

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const rowMenu = async (row: string, item: 'Edit' | 'Delete') => {
  await userEvent.click(await screen.findByRole('button', { name: `Actions for ${row}` }))
  await userEvent.click(screen.getByRole('menuitem', { name: item }))
}

describe('app shell', () => {
  it('sends an unknown address to the dashboard and navigates from the sidebar', async () => {
    fakeApi()
    renderAt('/nowhere')
    expect(await heading('Dashboard')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: 'Deals' }))
    expect(await heading('Deals')).toBeInTheDocument()
  })
  it('says when the server cannot be used, with a retry', async () => {
    fakeApi({ 'GET /meta': new Error('Not today.') })
    renderAt('/')
    expect(await screen.findByRole('alert')).toHaveTextContent('Not today.')
    fakeApi()
    await userEvent.click(button('Try again'))
    expect(await heading('Dashboard')).toBeInTheDocument()
  })
})

describe('organizations list', () => {
  it('searches, adds and edits', async () => {
    const writes = fakeApi()
    renderAt('/organizations')
    await userEvent.type(await screen.findByRole('searchbox'), 'tools')
    expect(screen.queryByText('Bolt')).not.toBeInTheDocument()

    await userEvent.click(button('Add organization'))
    await userEvent.type(screen.getByLabelText('Name'), 'Crate')
    await userEvent.click(button('Save'))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(writes[0]).toMatchObject({ method: 'POST', path: '/organizations', body: { name: 'Crate' } })

    await rowMenu('Acme', 'Edit')
    expect(screen.getByLabelText('Name')).toHaveValue('Acme')
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
  it('counts what goes with a delete, then deletes', async () => {
    const writes = fakeApi()
    renderAt('/organizations')
    await rowMenu('Acme', 'Delete')
    expect(await screen.findByText('This also deletes 1 deal and 2 activities.')).toBeInTheDocument()
    expect(screen.getByText('1 contact stays, with no organization.')).toBeInTheDocument()
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: /Delete/ }))
    await waitFor(() => expect(writes).toEqual([{ method: 'DELETE', path: '/organizations/1', body: undefined }]))
  })
  it('keeps the confirmation open when the delete fails', async () => {
    fakeApi({ 'DELETE /organizations/1': new Error('Not allowed.') })
    renderAt('/organizations')
    await rowMenu('Acme', 'Delete')
    await screen.findByText(/This also deletes/)
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: /Delete/ }))
    expect(await screen.findByText('Not allowed.')).toBeInTheDocument()
  })
  it('blocks a delete when the counts cannot be loaded', async () => {
    fakeApi({ 'GET /organizations/1/delete-impact': new Error('No counts.') })
    renderAt('/organizations')
    await rowMenu('Acme', 'Delete')
    expect(await screen.findByText(/nothing can be deleted yet/)).toBeInTheDocument()
    expect(within(screen.getByRole('alertdialog')).getByRole('button', { name: /Delete/ })).toBeDisabled()
  })
  it('opens a record when its row is clicked', async () => {
    fakeApi()
    renderAt('/organizations')
    await userEvent.click(await screen.findByText('Tools'))
    expect(await heading('Acme')).toBeInTheDocument()
  })
})

describe('contacts list', () => {
  it('filters by status', async () => {
    fakeApi()
    renderAt('/contacts')
    await userEvent.click(await screen.findByRole('tab', { name: /Lead/ }))
    expect(screen.getByText('Bo Free')).toBeInTheDocument()
    expect(screen.queryByText('Ann Lee')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: /Qualified/ }))
    expect(screen.getByText('No qualified contacts. Add one to get started.')).toBeInTheDocument()
  })
  it('adds, edits, asks before deleting and opens a contact', async () => {
    const writes = fakeApi()
    renderAt('/contacts')
    await rowMenu('Ann Lee', 'Edit')
    await waitFor(() => expect(screen.getByLabelText('Organization')).toHaveValue('1'))
    await userEvent.click(button('Save'))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(writes[0]).toMatchObject({ method: 'PATCH', path: '/contacts/1', body: { organization_id: 1 } })

    await userEvent.click(button('Add contact'))
    await userEvent.type(await screen.findByLabelText('Name'), 'Cy')
    await userEvent.click(button('Save'))
    await waitFor(() => expect(writes[1]).toMatchObject({ method: 'POST', body: { organization_id: null } }))

    await rowMenu('Ann Lee', 'Delete')
    expect(await screen.findByText('1 deal stays, with no main contact.')).toBeInTheDocument()
    await userEvent.click(button('Cancel'))

    await userEvent.click(screen.getByText('Buyer'))
    expect(await heading('Ann Lee')).toBeInTheDocument()
  })
})

describe('deals list', () => {
  it('marks late deals, adds, edits and asks before deleting', async () => {
    fakeApi()
    renderAt('/deals')
    expect(await screen.findByText('Late')).toBeInTheDocument()
    await userEvent.click(button('Stage'))
    await userEvent.click(button('Add deal'))
    expect(screen.getByRole('dialog', { name: 'Add deal' })).toBeInTheDocument()
    await userEvent.click(button('Close'))
    await rowMenu('Rollout', 'Edit')
    expect(await screen.findByLabelText('Name')).toHaveValue('Rollout')
    await userEvent.click(button('Cancel'))
    await rowMenu('Rollout', 'Delete')
    expect(await screen.findByText('This also deletes 2 activities.')).toBeInTheDocument()
  })
})
