import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { asStaff, detail, json, list, listItem, renderApp } from './test/helpers'

const applicant = { id: 'u9', full_name: 'Budi Santoso', email: 'budi@example.test' }
const member = (overrides: Record<string, unknown> = {}) => ({
  id: 'm1',
  applicant,
  status: 'submitted',
  nik: '3174010101900001',
  kk_number: '3174010101900002',
  ktp_address: 'Jalan Melati 10, Jakarta',
  domicile_address: 'Jalan Melati 10, Jakarta',
  phone: '0812 3456 7890',
  reason: null,
  submitted_at: '2026-12-01T02:00:00Z',
  decided_at: null,
  documents: { ktp: false, kk: false, sim: false, selfie: false, residence: false, job: false },
  residence_required: false,
  events: [{ status: 'submitted', note: null, created_at: '2026-12-01T02:00:00Z' }],
  ...overrides,
})
const review = ['member.read', 'member.review']

describe('members', () => {
  it('lists the applications and filters them by status', async () => {
    const seen: string[] = []
    asStaff({ 'GET /admin/members': (request) => (seen.push(new URL(request.url).search), list([member()])) }, review)
    renderApp('/members')
    expect(await screen.findByRole('link', { name: 'Budi Santoso' })).toHaveAttribute('href', '/members/m1')
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'survey')
    await waitFor(() => expect(seen[seen.length - 1]).toContain('status=survey'))
  })

  it('starts the survey after saying that the applicant is emailed', async () => {
    let body: unknown
    asStaff(
      {
        'GET /admin/members/m1': json(200, { data: member() }),
        'POST /admin/members/m1/status': async (request: Request) => ((body = await request.json()), json(200, { data: member({ status: 'survey' }) })),
      } as never,
      review,
    )
    renderApp('/members/m1')
    await userEvent.click(await screen.findByRole('button', { name: 'Start survey' }))
    expect(screen.getByText(/The applicant is emailed that the survey is today/)).toBeInTheDocument()
    await userEvent.click(screen.getAllByRole('button', { name: 'Start survey' })[1])
    expect(await screen.findByText('Survey started. The applicant was emailed.')).toBeInTheDocument()
    expect(body).toEqual({ action: 'survey' })
  })

  it('does not reject without a reason', async () => {
    const calls = asStaff({ 'GET /admin/members/m1': json(200, { data: member() }) }, review)
    renderApp('/members/m1')
    await userEvent.click(await screen.findByRole('button', { name: 'Reject application' }))
    const before = calls.length
    await userEvent.click(screen.getAllByRole('button', { name: 'Reject application' })[1])
    expect(await screen.findByRole('alert')).toHaveTextContent('Write the reason first.')
    expect(calls.length).toBe(before)
  })

  it('shows no decision to a role that may only read', async () => {
    asStaff({ 'GET /admin/members/m1': json(200, { data: member() }) }, ['member.read'])
    renderApp('/members/m1')
    await screen.findByRole('heading', { name: 'Budi Santoso' })
    expect(screen.queryByRole('button', { name: 'Start survey' })).not.toBeInTheDocument()
  })
})

describe('the deposit at pickup and return', () => {
  it('does not record the pickup of a non-member until the deposit is ticked', async () => {
    let body: unknown
    asStaff({
      'GET /admin/bookings/b1': json(200, { data: detail({ status: 'confirmed', member: false, deposit_due: 1000000 }) }),
      'PUT /admin/bookings/b1/pickup-note': json(200, { data: detail({ pickup_note: true }) }),
      'POST /admin/bookings/b1/pickup': async (request: Request) => ((body = await request.json()), json(200, { data: listItem({ status: 'picked_up' }) })),
    } as never)
    renderApp('/bookings/b1')
    await userEvent.click(await screen.findByRole('button', { name: 'Record pickup' }))
    await userEvent.type(screen.getByLabelText('Odometer (km)'), '100')
    await userEvent.type(screen.getByLabelText('Fuel level (%)'), '50')
    await userEvent.upload(screen.getByLabelText(/Note signed by the renter/), new File(['x'], 'note.jpg', { type: 'image/jpeg' }))
    await userEvent.click(screen.getAllByRole('button', { name: 'Record pickup' })[1])
    expect(await screen.findByRole('alert')).toHaveTextContent('Take the deposit of Rp 1.000.000')
    await userEvent.click(screen.getByRole('button', { name: 'Back to the form' }))
    await userEvent.click(screen.getByLabelText('I have received the deposit'))
    await userEvent.click(screen.getAllByRole('button', { name: 'Record pickup' })[1])
    await waitFor(() => expect(body).toMatchObject({ deposit_amount: 1000000 }))
  })

  it('asks why part of the deposit is kept at return', async () => {
    let body: unknown
    asStaff({
      'GET /admin/bookings/b1': json(200, { data: detail({ status: 'picked_up', handovers: [{ kind: 'pickup', odometer_km: 100, fuel_level: 90, notes: null, handled_by: null, handled_at: '2027-02-10T03:00:00Z', deposit_amount: 1000000, deposit_note: null }] }) }),
      'POST /admin/bookings/b1/return': async (request: Request) => ((body = await request.json()), json(200, { data: { ...listItem({ status: 'returned' }), late_fee: 0 } })),
    } as never)
    renderApp('/bookings/b1')
    await userEvent.click(await screen.findByRole('button', { name: 'Record return' }))
    await userEvent.type(screen.getByLabelText('Odometer (km)'), '200')
    await userEvent.type(screen.getByLabelText('Fuel level (%)'), '50')
    await userEvent.clear(screen.getByLabelText('Deposit given back (Rp)'))
    await userEvent.type(screen.getByLabelText('Deposit given back (Rp)'), '800000')
    await userEvent.type(screen.getByLabelText('Why Rp 200.000 is kept'), 'Scratched bumper')
    await userEvent.click(screen.getAllByRole('button', { name: 'Record return' })[1])
    await waitFor(() => expect(body).toMatchObject({ deposit_returned: 800000, deposit_note: 'Scratched bumper' }))
  })
})

describe('new membership notifications', () => {
  it('shows the submitted application count in the sidebar and on the Today page', async () => {
    asStaff({ 'GET /admin/members': list([member()], { total: 2 }) }, review)
    renderApp('/')
    expect(await screen.findByText(/2 new membership applications are waiting for review/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Review' })).toHaveAttribute('href', '/members?status=submitted')
    expect(screen.getByRole('link', { name: /Members\s*\(2 new\)/ })).toHaveAttribute('href', '/members')
  })
})
