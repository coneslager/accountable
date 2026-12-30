import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ContactForm } from '../src/forms/ContactForm'
import { DealDrawer, DealForm } from '../src/forms/DealForm'
import { OrganizationForm } from '../src/forms/OrganizationForm'
import { ApiError } from '../src/api/client'
import { QueryBoundary } from '../src/components/states'
import {
  activitySchema,
  contactChoices,
  contactSchema,
  dealSchema,
  organizationSchema,
  probabilityForStage,
} from '../src/forms/schemas'
import { TEST_META } from '../src/components/MetaContext'
import type { Contact, Deal, Organization } from '../src/lib/types'
import { renderWithApp } from './test-utils'

const PROB = { new: 10, qualified: 25, proposal: 50, negotiation: 75, won: 100, lost: 0 } as const
const contact = (id: number, name: string, organization_id: number | null): Contact => ({
  id,
  name,
  email: null,
  phone: null,
  job_title: null,
  organization_id,
  organization_name: null,
  status: 'lead',
})
const orgs: Organization[] = [
  { id: 1, name: 'Acme', website: null, industry: null, notes: null },
  { id: 2, name: 'Bolt', website: null, industry: null, notes: null },
  { id: 3, name: 'Empty Co', website: null, industry: null, notes: null },
]
const contacts = [
  contact(1, 'Ann (Acme)', 1),
  contact(2, 'Bo (Bolt)', 2),
  contact(3, 'Free Lance', null),
  contact(4, 'Al (Acme)', 1),
]

describe('required fields', () => {
  it('organization needs a name', () => {
    expect(organizationSchema.safeParse({ name: '  ', website: '', industry: '', notes: '' }).success).toBe(false)
    expect(organizationSchema.safeParse({ name: 'A', website: '', industry: '', notes: '' }).success).toBe(true)
  })
  it('contact needs a name and a sensible email', () => {
    const ok = { name: 'A', email: '', phone: '', job_title: '', organization_id: '', status: 'lead' }
    expect(contactSchema.safeParse(ok).success).toBe(true)
    expect(contactSchema.safeParse({ ...ok, name: '' }).success).toBe(false)
    expect(contactSchema.safeParse({ ...ok, email: 'nope' }).success).toBe(false)
    expect(contactSchema.safeParse({ ...ok, email: 'a@b.co' }).success).toBe(true)
  })
  it('deal needs a name, an organization, a number value and a probability from 0 to 100', () => {
    const ok = {
      name: 'D',
      organization_id: '1',
      contact_id: '',
      stage: 'new',
      value: '12500',
      probability: '10',
      close_date: '',
    }
    expect(dealSchema.safeParse(ok).success).toBe(true)
    expect(dealSchema.safeParse({ ...ok, name: '' }).success).toBe(false)
    expect(dealSchema.safeParse({ ...ok, organization_id: '' }).success).toBe(false)
    expect(dealSchema.safeParse({ ...ok, value: 'lots' }).success).toBe(false)
    expect(dealSchema.safeParse({ ...ok, probability: '101' }).success).toBe(false)
    expect(dealSchema.safeParse({ ...ok, probability: '' }).success).toBe(false)
    expect(dealSchema.safeParse({ ...ok, value: '' }).success).toBe(true)
  })
  it('activity needs a description', () => {
    const ok = {
      contact_id: '1',
      deal_id: '',
      type: 'call',
      description: 'Rang',
      occurred_at: '2026-12-23T10:00',
      follow_up_date: '',
      done: false,
    }
    expect(activitySchema.safeParse(ok).success).toBe(true)
    expect(activitySchema.safeParse({ ...ok, description: ' ' }).success).toBe(false)
    expect(activitySchema.safeParse({ ...ok, type: 'stage_change' }).success).toBe(false)
    expect(activitySchema.safeParse({ ...ok, contact_id: '' }).success).toBe(false)
    expect(activitySchema.safeParse({ ...ok, contact_id: '', deal_id: '2' }).success).toBe(true)
  })
})

describe('probability and contact choices', () => {
  it('fills probability from the stage', () => {
    expect(probabilityForStage('proposal', PROB)).toBe('50')
    expect(probabilityForStage('won', PROB)).toBe('100')
    expect(probabilityForStage('lost', PROB)).toBe('0')
  })
  it("limits contacts to the organization's own", () => {
    expect(contactChoices(contacts, 1).map((c) => c.name)).toEqual(['Ann (Acme)', 'Al (Acme)'])
  })
  it('falls back to contacts with no organization when the organization has none', () => {
    expect(contactChoices(contacts, 3).map((c) => c.name)).toEqual(['Free Lance'])
  })
  it("keeps the deal's own contact on offer", () => {
    expect(contactChoices(contacts, 1, 2).map((c) => c.name)).toEqual(['Ann (Acme)', 'Al (Acme)', 'Bo (Bolt)'])
  })
  it('offers nothing until an organization is chosen', () => {
    expect(contactChoices(contacts, null)).toEqual([])
  })
})

describe('DealForm', () => {
  const setup = (onSubmit = vi.fn().mockResolvedValue(undefined)) => {
    renderWithApp(<DealForm organizations={orgs} contacts={contacts} onSubmit={onSubmit} onCancel={() => {}} />)
    return onSubmit
  }
  it('fills the probability from the stage and keeps it editable', async () => {
    setup()
    const prob = screen.getByLabelText('Probability (%)')
    expect(prob).toHaveValue('10')
    await userEvent.selectOptions(screen.getByLabelText('Stage'), 'negotiation')
    expect(prob).toHaveValue('75')
    await userEvent.clear(prob)
    await userEvent.type(prob, '80')
    expect(prob).toHaveValue('80')
  })
  it('limits the contact choices to the chosen organization', async () => {
    setup()
    await userEvent.selectOptions(screen.getByLabelText('Organization'), 'Acme')
    const options = Array.from(screen.getByLabelText('Main contact').querySelectorAll('option')).map(
      (o) => o.textContent,
    )
    expect(options).toEqual(['No main contact', 'Ann (Acme)', 'Al (Acme)'])
  })
  it('clears a contact who is not at the newly chosen organization', async () => {
    setup()
    await userEvent.selectOptions(screen.getByLabelText('Organization'), 'Acme')
    await userEvent.selectOptions(screen.getByLabelText('Main contact'), 'Ann (Acme)')
    await userEvent.selectOptions(screen.getByLabelText('Organization'), 'Bolt')
    await waitFor(() => expect(screen.getByLabelText('Main contact')).toHaveValue(''))
  })
  it('shows what is missing and does not submit', async () => {
    const onSubmit = setup()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Name is required.')).toBeInTheDocument()
    expect(screen.getByText('Choose an organization.')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })
  it('sends cents, numbers and nulls', async () => {
    const onSubmit = setup()
    await userEvent.type(screen.getByLabelText('Name'), 'Big sale')
    await userEvent.selectOptions(screen.getByLabelText('Organization'), 'Acme')
    await userEvent.type(screen.getByLabelText('Value (US$)'), '12,500')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce())
    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Big sale',
      organization_id: 1,
      contact_id: null,
      stage: 'new',
      value_cents: 1250000,
      probability: 10,
      close_date: null,
    })
  })
  it('keeps what was typed and shows the message when the save fails', async () => {
    setup(vi.fn().mockRejectedValue(new ApiError('That contact works at a different organization.', 422)))
    await userEvent.type(screen.getByLabelText('Name'), 'Big sale')
    await userEvent.selectOptions(screen.getByLabelText('Organization'), 'Acme')
    await userEvent.type(screen.getByLabelText('Value (US$)'), '5000')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('That contact works at a different organization.')
    expect(screen.getByLabelText('Name')).toHaveValue('Big sale')
    expect(screen.getByLabelText('Organization')).toHaveValue('1')
    expect(screen.getByLabelText('Value (US$)')).toHaveValue('5000')
  })
})

describe('editing a deal', () => {
  const deal: Deal = {
    id: 7,
    name: 'D',
    organization_id: 1,
    organization_name: 'Acme',
    contact_id: 2,
    contact_name: 'Bo (Bolt)',
    stage: 'qualified',
    value_cents: 100,
    probability: 35,
    expected_cents: 35,
    close_date: '2027-02-01',
    position: 0,
    is_late: false,
  }
  it('restores the saved figures when the stage goes back, and keeps a contact who has moved', async () => {
    renderWithApp(
      <DealForm record={deal} organizations={orgs} contacts={contacts} onSubmit={vi.fn()} onCancel={() => {}} />,
    )
    expect(screen.getByLabelText('Main contact')).toHaveValue('2')
    await userEvent.selectOptions(screen.getByLabelText('Stage'), 'won')
    expect(screen.getByLabelText('Probability (%)')).toHaveValue('100')
    expect(screen.getByLabelText('Close date')).toHaveValue(TEST_META.today)
    await userEvent.selectOptions(screen.getByLabelText('Stage'), 'qualified')
    expect(screen.getByLabelText('Probability (%)')).toHaveValue('35')
    expect(screen.getByLabelText('Close date')).toHaveValue('2027-02-01')
  })
})

describe('close dates the form fills in', () => {
  const closed: Deal = {
    id: 8,
    name: 'W',
    organization_id: 1,
    organization_name: 'Acme',
    contact_id: null,
    contact_name: null,
    stage: 'won',
    value_cents: 100,
    probability: 100,
    expected_cents: 100,
    close_date: '2026-12-01',
    reopen_close_date: '2027-03-15',
    position: 0,
    is_late: false,
  }
  const pick = (stage: string) => userEvent.selectOptions(screen.getByLabelText('Stage'), stage)
  const date = () => screen.getByLabelText('Close date')
  it('brings back the earlier date when a closed deal is reopened', async () => {
    renderWithApp(
      <DealForm record={closed} organizations={orgs} contacts={contacts} onSubmit={vi.fn()} onCancel={() => {}} />,
    )
    await pick('proposal')
    expect(date()).toHaveValue('2027-03-15')
    await pick('won')
    expect(date()).toHaveValue('2026-12-01')
  })
  it('takes its own date back off a new deal', async () => {
    renderWithApp(<DealForm organizations={orgs} contacts={contacts} onSubmit={vi.fn()} onCancel={() => {}} />)
    await pick('won')
    await pick('proposal')
    expect(date()).toHaveValue('')
  })
  it('also when the form opened on Won', async () => {
    renderWithApp(
      <DealForm
        defaults={{ stage: 'won' }}
        organizations={orgs}
        contacts={contacts}
        onSubmit={vi.fn()}
        onCancel={() => {}}
      />,
    )
    await pick('new')
    expect(date()).toHaveValue('')
  })
  it('keeps a contact with no organization on a deal started from their page', async () => {
    renderWithApp(
      <DealForm
        defaults={{ contact_id: 3 }}
        organizations={orgs}
        contacts={contacts}
        onSubmit={vi.fn()}
        onCancel={() => {}}
      />,
    )
    await userEvent.selectOptions(screen.getByLabelText('Organization'), 'Acme')
    expect(screen.getByLabelText('Main contact')).toHaveValue('3')
  })
})

describe('when the server fails', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('the deal panel says so and offers a retry, not an endless "Loading"', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('down')))
    renderWithApp(<DealDrawer onClose={() => {}} />)
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent("Can't reach the server")
  })
  it('a failed refresh keeps the form and what was typed', async () => {
    const query = { data: [] as unknown, isPending: false, isError: false, error: null as unknown, refetch: () => {} }
    const view = (q: typeof query) => (
      <QueryBoundary query={q}>
        <input aria-label="Draft" />
      </QueryBoundary>
    )
    const { rerender } = render(view(query))
    await userEvent.type(screen.getByLabelText('Draft'), 'half written')
    rerender(view({ ...query, isError: true, error: new ApiError('Gone.') }))
    expect(screen.getByLabelText('Draft')).toHaveValue('half written')
    expect(screen.getByRole('alert')).toHaveTextContent('Gone.')
  })
})

describe('other forms keep what was typed on a failed save (R7)', () => {
  it('organization', async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValue(new ApiError("Can't reach the server. Check that Accountable is running, then try again."))
    renderWithApp(<OrganizationForm onSubmit={onSubmit} onCancel={() => {}} />)
    await userEvent.type(screen.getByLabelText('Name'), 'Acme')
    await userEvent.type(screen.getByLabelText('Notes'), 'Big client')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach the server")
    expect(screen.getByLabelText('Name')).toHaveValue('Acme')
    expect(screen.getByLabelText('Notes')).toHaveValue('Big client')
  })
  it('contact: name is required and email is checked', async () => {
    const onSubmit = vi.fn()
    renderWithApp(<ContactForm onSubmit={onSubmit} onCancel={() => {}} />)
    await userEvent.type(screen.getByLabelText('Email'), 'nope')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Name is required.')).toBeInTheDocument()
    expect(screen.getByText('Enter an email like name@company.com.')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })
})
