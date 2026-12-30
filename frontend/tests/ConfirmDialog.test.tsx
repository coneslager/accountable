import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConfirmDialog } from '../src/components/ConfirmDialog'
import { impactLines } from '../src/lib/impact'

describe('ConfirmDialog', () => {
  const props = () => ({ onConfirm: vi.fn(), onCancel: vi.fn() })

  it('names the record and shows each count', () => {
    const lines = impactLines({
      kind: 'organization',
      name: 'Acme',
      deals: 3,
      activities: 12,
      contacts_unlinked: 4,
      won_deals: 0,
      won_value_cents: 0,
    })
    render(<ConfirmDialog title="Delete Acme?" lines={lines} {...props()} />)
    expect(screen.getByRole('alertdialog', { name: 'Delete Acme?' })).toBeInTheDocument()
    expect(screen.getByText('This also deletes 3 deals and 12 activities.')).toBeInTheDocument()
    expect(screen.getByText('4 contacts stay, with no organization.')).toBeInTheDocument()
  })
  it('Cancel does nothing else', async () => {
    const p = props()
    render(<ConfirmDialog title="Delete X?" lines={['x']} {...p} />)
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(p.onCancel).toHaveBeenCalledOnce()
    expect(p.onConfirm).not.toHaveBeenCalled()
  })
  it('Escape cancels', async () => {
    const p = props()
    render(<ConfirmDialog title="Delete X?" lines={['x']} {...p} />)
    await userEvent.keyboard('{Escape}')
    expect(p.onCancel).toHaveBeenCalledOnce()
    expect(p.onConfirm).not.toHaveBeenCalled()
  })
  it('Confirm calls delete once', async () => {
    const p = props()
    render(<ConfirmDialog title="Delete X?" lines={['x']} {...p} />)
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(p.onConfirm).toHaveBeenCalledOnce()
    expect(p.onCancel).not.toHaveBeenCalled()
  })
  it('cannot be confirmed while busy', () => {
    render(<ConfirmDialog title="Delete X?" lines={['x']} busy {...props()} />)
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled()
  })
  it('shows an error and stays open', () => {
    render(<ConfirmDialog title="Delete X?" lines={['x']} error="That deal no longer exists." {...props()} />)
    expect(screen.getByRole('alert')).toHaveTextContent('That deal no longer exists.')
  })
})

describe('impactLines (the Deleting table)', () => {
  it('organization: counts, kept contacts and the won note (Concern 5)', () => {
    const lines = impactLines({
      kind: 'organization',
      name: 'A',
      deals: 3,
      activities: 12,
      contacts_unlinked: 4,
      won_deals: 1,
      won_value_cents: 1200000,
    })
    expect(lines).toEqual([
      'This also deletes 3 deals and 12 activities.',
      '4 contacts stay, with no organization.',
      '1 of the deals is won, worth US$12,000. Deleting it lowers revenue won in earlier months.',
    ])
  })
  it('uses singular forms', () => {
    expect(
      impactLines({ kind: 'organization', name: 'A', deals: 1, activities: 1, contacts_unlinked: 1, won_deals: 0 }),
    ).toEqual(['This also deletes 1 deal and 1 activity.', '1 contact stays, with no organization.'])
  })
  it('contact: its activities, and deals that lose their main contact', () => {
    expect(impactLines({ kind: 'contact', name: 'P', activities: 2, deals_unlinked: 3 })).toEqual([
      'This also deletes 2 activities.',
      '3 deals stay, with no main contact.',
    ])
  })
  it('deal: its activities', () => {
    expect(impactLines({ kind: 'deal', name: 'D', activities: 5 })).toEqual(['This also deletes 5 activities.'])
  })
  it('says so when nothing else is linked', () => {
    expect(impactLines({ kind: 'deal', name: 'D', activities: 0 })).toEqual(['Nothing else is linked to it.'])
  })
})

describe('when the counts are unknown', () => {
  it('cannot be confirmed', () => {
    render(<ConfirmDialog title="Delete Acme?" lines={[]} blocked onConfirm={() => {}} onCancel={() => {}} />)
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled()
  })
})
