import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { asStaff, detail, json, listItem, renderApp } from './test/helpers'

const job = (overrides: Record<string, unknown> = {}) => ({ id: 'b1', code: 'RC-1', car: 'Toyota Avanza', customer: 'Budi', rental_type: 'self_drive', start_date: '2026-11-28', end_date: '2026-11-30', days_late: 0, ...overrides })

const queues = (overrides: Record<string, unknown> = {}) =>
  json(200, {
    data: {
      date: '2026-11-30',
      pickups: [job({ id: 'p1', car: 'Honda Brio', start_date: '2026-11-30' }), job({ id: 'p2', car: 'Suzuki Ertiga', days_late: 2 })],
      pickups_total: 2,
      returns: [job(), job({ id: 'r2', car: 'Daihatsu Xenia', customer: 'Sari', days_late: 1 })],
      returns_total: 2,
      returns_late: 1,
      pickups_late: 1,
      ...overrides,
    },
  })

describe('the work list', () => {
  it('opens on what is due today, and keeps the late jobs for their own tab', async () => {
    const seen: string[] = []
    asStaff({ 'GET /admin/today/queues': (request: Request) => (seen.push(new URL(request.url).search), queues()) } as never, ['booking.read'])
    renderApp('/work')
    const table = await screen.findByRole('table', { name: 'Jobs due today' })
    expect(seen[0]).toContain('limit=100')
    expect(within(table).getByRole('link', { name: /Honda Brio/ })).toHaveAttribute('href', '/bookings/p1')
    expect(within(table).getByText('Toyota Avanza')).toBeInTheDocument()
    expect(within(table).queryByText('Suzuki Ertiga')).not.toBeInTheDocument()
    expect(within(table).queryByText('Daihatsu Xenia')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Today 2' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Late 2' })).toHaveAttribute('aria-pressed', 'false')
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Today' })).toHaveAttribute('href', '/')
  })

  it('shows the late jobs, the most overdue first, with how late each one is', async () => {
    asStaff({ 'GET /admin/today/queues': queues() }, ['booking.read'])
    renderApp('/work?tab=late')
    const table = await screen.findByRole('table', { name: 'Late jobs, the most overdue first' })
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows[0]).toHaveTextContent('Suzuki Ertiga')
    expect(rows[0]).toHaveTextContent('2 days')
    expect(rows[1]).toHaveTextContent('Daihatsu Xenia')
    expect(rows[1]).toHaveTextContent('1 day')
    expect(screen.getByText(/These should already be done/)).toBeInTheDocument()
  })

  it('switches between the tabs and filters by kind', async () => {
    asStaff({ 'GET /admin/today/queues': queues() }, ['booking.read'])
    renderApp('/work')
    await screen.findByText('Honda Brio')
    await userEvent.click(screen.getByRole('button', { name: 'Returns 1' }))
    expect(screen.queryByText('Honda Brio')).not.toBeInTheDocument()
    expect(screen.getByText('Toyota Avanza')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Late 2' }))
    expect(await screen.findByText('Daihatsu Xenia')).toBeInTheDocument()
  })

  it('says so when nothing is due, and when nothing is late', async () => {
    asStaff({ 'GET /admin/today/queues': queues({ pickups: [], pickups_total: 0, returns: [], returns_total: 0, pickups_late: 0, returns_late: 0 }) }, ['booking.read'])
    renderApp('/work')
    expect(await screen.findByText(/Nothing else is due today/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Late 0' }))
    expect(await screen.findByText(/Nothing is late/)).toBeInTheDocument()
  })

  it('says when the list is cut short', async () => {
    asStaff({ 'GET /admin/today/queues': queues({ returns_total: 130 }) }, ['booking.read'])
    renderApp('/work')
    expect(await screen.findByText(/Showing the 4 most urgent of 132/)).toBeInTheDocument()
  })

  it('records a pickup from the row, then refreshes the list', async () => {
    let body: unknown
    let queueCalls = 0
    asStaff(
      {
        'GET /admin/today/queues': () => (queueCalls++, queues()),
        'GET /admin/bookings/p1': json(200, { data: detail({ id: 'p1', status: 'confirmed' }) }),
        'PUT /admin/bookings/p1/pickup-note': json(200, { data: detail({ id: 'p1', pickup_note: true }) }),
        'POST /admin/bookings/p1/pickup': async (request: Request) => {
          body = await request.json()
          return json(200, { data: listItem({ status: 'picked_up' }) })
        },
      } as never,
      ['booking.read', 'booking.pickup'],
    )
    renderApp('/work')
    expect(await screen.findByRole('button', { name: 'Record pickup' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Record return' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Record pickup' }))
    await userEvent.type(await screen.findByLabelText('Odometer (km)'), '500')
    await userEvent.type(screen.getByLabelText('Fuel level (%)'), '90')
    await userEvent.upload(screen.getByLabelText(/Note signed by the renter/), new File(['x'], 'note.jpg', { type: 'image/jpeg' }))
    await userEvent.click(screen.getAllByRole('button', { name: 'Record pickup' })[1])
    expect(await screen.findByText('Pickup recorded. The booking is now picked up.')).toBeInTheDocument()
    expect(body).toEqual({ odometer_km: 500, fuel_level: 90 })
    await waitFor(() => expect(queueCalls).toBe(2))
  })

  it('lets a role that may cancel free the car of a late pickup, but not of one due today', async () => {
    let body: unknown
    let queueCalls = 0
    asStaff(
      {
        'GET /admin/today/queues': () => (queueCalls++, queues()),
        'GET /admin/bookings/p2': json(200, { data: detail({ id: 'p2', status: 'confirmed' }) }),
        'POST /admin/bookings/p2/cancel': async (request: Request) => {
          body = await request.json()
          return json(200, { data: { id: 'p2', status: 'cancelled', refund_amount: 0 } })
        },
      } as never,
      ['booking.read', 'booking.cancel'],
    )
    renderApp('/work')
    await screen.findByText('Honda Brio')
    expect(screen.queryByRole('button', { name: /More actions/ })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Late 2' }))
    await userEvent.click(await screen.findByRole('button', { name: 'More actions for RC-1' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Cancel booking' }))
    await userEvent.type(await screen.findByLabelText('Reason (optional)'), 'The renter did not come')
    await userEvent.click(screen.getByRole('button', { name: 'Cancel this booking' }))
    expect(await screen.findByText(/Booking cancelled/)).toBeInTheDocument()
    expect(body).toEqual({ reason: 'The renter did not come' })
    await waitFor(() => expect(queueCalls).toBe(2))
  })

  it('does not offer to cancel a late return, because the car is with the renter', async () => {
    asStaff({ 'GET /admin/today/queues': queues() }, ['booking.read', 'booking.cancel'])
    renderApp('/work?tab=late')
    await screen.findByText('Daihatsu Xenia')
    expect(screen.getAllByRole('button', { name: /More actions/ })).toHaveLength(1)
  })

  it('offers no action on a row to a role that may only look', async () => {
    asStaff({ 'GET /admin/today/queues': queues() }, ['booking.read'])
    renderApp('/work')
    await screen.findByText('Honda Brio')
    expect(screen.queryByRole('button', { name: /Record/ })).not.toBeInTheDocument()
  })

  it('is in the side menu for a role that reads bookings, and marks the page it is on', async () => {
    asStaff({ 'GET /admin/today/queues': queues() }, ['booking.read'])
    renderApp('/work')
    const link = await screen.findByRole('link', { name: 'Work due' })
    expect(link).toHaveAttribute('href', '/work')
    expect(link).toHaveAttribute('aria-current', 'page')
  })

  it('is closed to a role that cannot read bookings', async () => {
    asStaff({}, ['promotion.manage'])
    renderApp('/work')
    expect(await screen.findByRole('heading', { name: 'No access' })).toBeInTheDocument()
  })
})
