import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { call, fakeApi, renderAt } from './fake-api'

afterEach(() => vi.unstubAllGlobals())

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
const confirmDelete = async () => {
  const dialog = screen.getByRole('alertdialog')
  await waitFor(() => expect(within(dialog).getByRole('button', { name: /Delete/ })).toBeEnabled())
  await userEvent.click(within(dialog).getByRole('button', { name: /Delete/ }))
}

describe('organization page', () => {
  it('adds a contact, a deal and an edit from the page, then deletes it', async () => {
    const writes = fakeApi()
    renderAt('/organizations/1')
    expect(await heading('Acme')).toBeInTheDocument()
    for (const name of ['Add contact', 'Add deal', 'Edit']) {
      await userEvent.click(button(name))
      expect(screen.getByRole('dialog')).toBeInTheDocument()
      await userEvent.keyboard('{Escape}')
    }
    await userEvent.click(button('Delete'))
    await confirmDelete()
    expect(await heading('Organizations')).toBeInTheDocument()
    expect(writes).toEqual([{ method: 'DELETE', path: '/organizations/1', body: undefined }])
  })
  it('offers nothing to log against until there is a contact or a deal', async () => {
    fakeApi({ 'GET /activities?organization_id=2': [] })
    renderAt('/organizations/2')
    expect(await screen.findByText('Nothing logged yet.')).toBeInTheDocument()
    expect(screen.getByText('No contacts yet.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Log activity' })).not.toBeInTheDocument()
  })
})

describe('contact page', () => {
  it('logs, edits, ticks off and deletes activities', async () => {
    const writes = fakeApi()
    renderAt('/contacts/1')
    expect(await heading('Ann Lee')).toBeInTheDocument()

    await userEvent.click(button('Log activity'))
    const description = await screen.findByLabelText('Description')
    await userEvent.type(description, 'Met for coffee')
    await userEvent.click(button('Save'))
    await closed()
    expect(writes[0]).toMatchObject({ method: 'POST', body: { contact_id: 1, deal_id: null, done: false } })

    await userEvent.click(await screen.findByRole('button', { name: `Edit ${call.description}` }))
    await userEvent.click(await screen.findByLabelText('Follow-up is done'))
    await userEvent.click(button('Save'))
    await closed()
    expect(writes[1]).toMatchObject({ path: '/activities/1', body: { done: true, deal_id: 1 } })

    await userEvent.click(screen.getByRole('checkbox', { name: `Mark done: ${call.description}` }))
    await waitFor(() => expect(writes[2]).toMatchObject({ method: 'PATCH', body: { done: true } }))

    await userEvent.click(button(`Delete ${call.description}`))
    await confirmDelete()
    await waitFor(() => expect(writes[3]).toMatchObject({ method: 'DELETE', path: '/activities/1' }))
  })
  it('says when ticking off fails', async () => {
    fakeApi({ 'PATCH /activities/1': new Error('Disk full.') })
    renderAt('/contacts/1')
    await userEvent.click(await screen.findByRole('checkbox', { name: `Mark done: ${call.description}` }))
    expect(await screen.findByRole('alert')).toHaveTextContent("That change wasn't saved. Disk full.")
  })
  it('adds a deal, edits and deletes the contact', async () => {
    fakeApi()
    renderAt('/contacts/1')
    await heading('Ann Lee')
    await userEvent.click(button('Add deal'))
    await waitFor(() => expect(screen.getByLabelText('Main contact')).toHaveValue('1'))
    await userEvent.keyboard('{Escape}')
    await userEvent.click(button('Edit'))
    expect(await screen.findByRole('dialog', { name: 'Edit contact' })).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    await userEvent.click(button('Delete'))
    await confirmDelete()
    expect(await heading('Contacts')).toBeInTheDocument()
  })
  it('shows what is not set', async () => {
    fakeApi({ 'GET /activities?contact_id=2': [] })
    renderAt('/contacts/2')
    expect(await screen.findByText('No deals with this contact yet.')).toBeInTheDocument()
    expect(screen.getAllByText('Not set').length).toBeGreaterThan(0)
  })
})

describe('deal page', () => {
  it('shows the figures, edits and deletes', async () => {
    fakeApi()
    renderAt('/deals/1')
    expect(await heading('Rollout')).toBeInTheDocument()
    expect(screen.getByText('50%')).toBeInTheDocument()
    await userEvent.click(button('Edit'))
    expect(await screen.findByRole('dialog', { name: 'Edit deal' })).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    await userEvent.click(button('Delete'))
    await confirmDelete()
    expect(await heading('Deals')).toBeInTheDocument()
  })
})

describe('where a form starts', () => {
  it('puts the cursor in the first field, even when the form waits for data', async () => {
    fakeApi()
    renderAt('/contacts')
    await userEvent.click(await screen.findByRole('button', { name: 'Add contact' }))
    await waitFor(() => expect(screen.getByLabelText('Name')).toHaveFocus())
  })
})
