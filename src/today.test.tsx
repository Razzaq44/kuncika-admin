import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { asStaff, detail, json, listItem, renderApp } from './test/helpers'

const fleet = () => json(200, { data: { date: '2026-11-30', active: 12, out: 7, maintenance: 1, available: 4 } })

const job = (overrides: Record<string, unknown> = {}) => ({ id: 'b1', code: 'RC-1', car: 'Toyota Avanza', customer: 'Budi', rental_type: 'self_drive', start_date: '2026-11-28', end_date: '2026-11-30', days_late: 0, ...overrides })

const queues = (overrides: Record<string, unknown> = {}) =>
  json(200, { data: { date: '2026-11-30', pickups: [job({ id: 'p1', car: 'Honda Brio', start_date: '2026-11-30' })], pickups_total: 1, returns: [job()], returns_total: 1, returns_late: 0, pickups_late: 1, ...overrides } })

const summary = (revenue: number, bookings: number) => json(200, { data: { from: '2026-11-01', to: '2026-12-01', revenue, late_fees: 0, bookings, average_booking_value: 0, bookings_by_status: {}, needs_review: 0 } })

describe('the today page', () => {
  it('shows the cars on the road as the main figure and the work due today', async () => {
    asStaff({ 'GET /admin/today/fleet': fleet(), 'GET /admin/today/queues': queues() }, ['car.read', 'booking.read'])
    renderApp('/')
    const tiles = await screen.findByLabelText('The fleet today')
    expect(within(tiles).getByText('7')).toBeInTheDocument()
    expect(within(tiles).getByText('of 12 active cars')).toBeInTheDocument()
    expect(within(tiles).getByText('free to rent')).toBeInTheDocument()
    const work = await screen.findByRole('region', { name: 'Work due today' })
    expect(within(work).getByRole('button', { name: 'Pickups 1' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(work).getByRole('button', { name: 'Returns 1' })).toHaveAttribute('aria-pressed', 'false')
    expect(within(work).getByRole('link', { name: /Honda Brio/ })).toHaveAttribute('href', '/bookings/p1')
    expect(within(work).queryByText('Toyota Avanza')).not.toBeInTheDocument()
    expect(within(work).getByText(/1 job is late and still open/)).toBeInTheDocument()
    expect(within(work).getByRole('link', { name: 'Update it' })).toHaveAttribute('href', '/work?tab=late')
    expect(within(work).getByRole('link', { name: 'See all 2' })).toHaveAttribute('href', '/work')
    await userEvent.click(within(work).getByRole('button', { name: 'Returns 1' }))
    expect(within(work).getByText('Toyota Avanza')).toBeInTheDocument()
    expect(within(work).queryByText('Honda Brio')).not.toBeInTheDocument()
  })

  it('says so in one line when nothing is due', async () => {
    asStaff({ 'GET /admin/today/queues': queues({ pickups: [], pickups_total: 0, returns: [], returns_total: 0 }) }, ['booking.read'])
    renderApp('/')
    expect(await screen.findByText(/Nothing is due today/)).toBeInTheDocument()
    expect(screen.queryByLabelText('The fleet today')).not.toBeInTheDocument()
  })

  it('opens on the returns when no pickup is due, and says when a kind has nothing', async () => {
    asStaff({ 'GET /admin/today/queues': queues({ pickups: [], pickups_total: 0 }) }, ['booking.read'])
    renderApp('/')
    expect(await screen.findByText('Toyota Avanza')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Pickups 0' }))
    expect(screen.getByText('No car waits to be picked up today')).toBeInTheDocument()
  })

  it('adds the late pickups and the late returns into one warning, and asks for three jobs of each kind', async () => {
    const seen: string[] = []
    asStaff({ 'GET /admin/today/queues': (request: Request) => (seen.push(new URL(request.url).search), queues({ pickups: [], pickups_total: 4, returns: [job()], returns_total: 25, returns_late: 3, pickups_late: 2 })) } as never, ['booking.read'])
    renderApp('/')
    expect(await screen.findByText(/5 jobs are late and still open/)).toBeInTheDocument()
    expect(seen[0]).toContain('limit=3')
    expect(seen[0]).toContain('scope=today')
  })

  it('shows only the first three jobs of the kind and counts all of them in the button', async () => {
    const many = [1, 2, 3, 4].map((n) => job({ id: `p${n}`, car: `Car ${n}` }))
    asStaff({ 'GET /admin/today/queues': queues({ pickups: many, pickups_total: 4, returns: [job()], returns_total: 25 }) }, ['booking.read'])
    renderApp('/')
    const work = await screen.findByRole('region', { name: 'Work due today' })
    expect(within(work).getAllByRole('listitem')).toHaveLength(3)
    expect(within(work).getByText('Car 3')).toBeInTheDocument()
    expect(within(work).queryByText('Car 4')).not.toBeInTheDocument()
    expect(within(work).getByRole('link', { name: 'See all 29' })).toHaveAttribute('href', '/work')
  })

  it('records a pickup straight from the row and refreshes', async () => {
    let queueCalls = 0
    asStaff(
      {
        'GET /admin/today/queues': () => (queueCalls++, queues()),
        'GET /admin/bookings/p1': json(200, { data: detail({ id: 'p1', status: 'confirmed' }) }),
        'PUT /admin/bookings/p1/pickup-note': json(200, { data: detail({ id: 'p1', pickup_note: true }) }),
        'POST /admin/bookings/p1/pickup': json(200, { data: listItem({ status: 'picked_up' }) }),
      } as never,
      ['booking.read', 'booking.pickup'],
    )
    renderApp('/')
    await userEvent.click(await screen.findByRole('button', { name: 'Record pickup' }))
    await userEvent.type(await screen.findByLabelText('Odometer (km)'), '500')
    await userEvent.type(screen.getByLabelText('Fuel level (%)'), '90')
    await userEvent.upload(screen.getByLabelText(/Note signed by the renter/), new File(['x'], 'note.jpg', { type: 'image/jpeg' }))
    await userEvent.click(screen.getAllByRole('button', { name: 'Record pickup' })[1])
    expect(await screen.findByText('Pickup recorded. The booking is now picked up.')).toBeInTheDocument()
    await waitFor(() => expect(queueCalls).toBe(2))
  })

  it('shows revenue against last month for a role that reads reports', async () => {
    const summaries = [summary(6000000, 9), summary(5000000, 7)]
    asStaff(
      {
        'GET /reports/summary': () => summaries.shift() ?? summary(0, 0),
        'GET /reports/top-cars': json(200, { data: [{ car_id: 'c1', slug: 'avanza', brand: 'Toyota', model: 'Avanza', revenue: 3000000, bookings: 4, days: 8 }] }),
        'GET /reports/utilization': json(200, { data: { from: '2026-11-01', to: '2026-12-01', days: 30, fleet: { used_days: 190, available_days: 300, utilization_percent: 63.3 }, cars: [] } }),
      },
      ['report.revenue.read', 'report.fleet.read'],
    )
    renderApp('/')
    expect(await screen.findByText(/9 paid bookings, up 20% on last month/)).toBeInTheDocument()
    expect(screen.getByText('Toyota Avanza')).toBeInTheDocument()
    expect(await screen.findByText('63%')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Work due today' })).not.toBeInTheDocument()
  })

  it('shows a plain message to a role with nothing to work on', async () => {
    asStaff({}, ['promotion.manage'])
    renderApp('/')
    expect(await screen.findByText(/Your role has no work here yet/)).toBeInTheDocument()
  })

  it('offers to retry a block that failed without hiding the others', async () => {
    asStaff({ 'GET /admin/today/fleet': json(500, { error: { code: 'internal', message: 'Something went wrong on our side' } }), 'GET /admin/today/queues': queues() }, ['car.read', 'booking.read'])
    renderApp('/')
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
    expect(await screen.findByRole('region', { name: 'Work due today' })).toBeInTheDocument()
  })
})
