import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { asStaff, json, renderApp } from './test/helpers'

const fleet = () => json(200, { data: { date: '2026-11-30', active: 12, out: 7, maintenance: 1, available: 4 } })

const job = (overrides: Record<string, unknown> = {}) => ({ id: 'b1', code: 'RC-1', car: 'Toyota Avanza', customer: 'Budi', rental_type: 'self_drive', start_date: '2026-11-28', end_date: '2026-11-30', days_late: 0, ...overrides })

const queues = (overrides: Record<string, unknown> = {}) =>
  json(200, { data: { date: '2026-11-30', pickups: [job({ id: 'p1', car: 'Honda Brio', start_date: '2026-11-29', days_late: 1 })], pickups_total: 1, returns: [job()], returns_total: 1, returns_late: 0, ...overrides } })

const summary = (revenue: number, bookings: number) => json(200, { data: { from: '2026-11-01', to: '2026-12-01', revenue, late_fees: 0, bookings, average_booking_value: 0, bookings_by_status: {}, needs_review: 0 } })

describe('the today page', () => {
  it('shows the cars on the road as the main figure and one list of the work due, late first', async () => {
    asStaff({ 'GET /admin/today/fleet': fleet(), 'GET /admin/today/queues': queues() }, ['car.read', 'booking.read'])
    renderApp('/')
    const tiles = await screen.findByLabelText('The fleet today')
    expect(within(tiles).getByText('7')).toBeInTheDocument()
    expect(within(tiles).getByText('of 12 active cars')).toBeInTheDocument()
    expect(within(tiles).getByText('free to rent')).toBeInTheDocument()
    const work = await screen.findByRole('region', { name: 'Work due today' })
    const links = within(work).getAllByRole('link')
    expect(links[0]).toHaveTextContent('Honda Brio')
    expect(links[0]).toHaveAttribute('href', '/bookings/p1')
    expect(links[0]).toHaveTextContent('Pickup')
    expect(links[1]).toHaveTextContent('Return')
    expect(within(work).getByText('1 day late')).toBeInTheDocument()
    expect(within(work).getByText('1 late')).toBeInTheDocument()
    expect(within(work).getByText('Today')).toBeInTheDocument()

    await userEvent.click(within(work).getByRole('button', { name: 'Returns 1' }))
    expect(within(work).queryByText('Honda Brio')).not.toBeInTheDocument()
    expect(within(work).getByText('Toyota Avanza')).toBeInTheDocument()
  })

  it('says so in one line when nothing is due, and when more is waiting than shown', async () => {
    asStaff({ 'GET /admin/today/queues': queues({ pickups: [], pickups_total: 0, returns: [], returns_total: 0 }) }, ['booking.read'])
    renderApp('/')
    expect(await screen.findByText(/Nothing is due today/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Returns/ })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('The fleet today')).not.toBeInTheDocument()
  })

  it('counts late work and says when the list is cut short', async () => {
    asStaff({ 'GET /admin/today/queues': queues({ pickups: [], pickups_total: 0, returns: [job()], returns_total: 25, returns_late: 3 }) }, ['booking.read'])
    renderApp('/')
    expect(await screen.findByText('3 late')).toBeInTheDocument()
    expect(screen.getByText(/Showing the 1 most urgent of 25/)).toBeInTheDocument()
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
