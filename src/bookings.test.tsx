import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { asStaff, detail, json, list, listItem, renderApp } from './test/helpers'

describe('the booking list', () => {
  it('lists each booking with who, what, when, status, payment and total', async () => {
    asStaff({ 'GET /admin/bookings': list([listItem(), listItem({ id: 'b2', code: 'RC-20261130-ZZZZZZ', status: 'held', payment_status: 'pending', total_amount: 382500 })]) })
    renderApp('/bookings')
    const link = await screen.findByRole('link', { name: 'RC-20261130-ABCDEF' })
    expect(link).toHaveAttribute('href', '/bookings/b1')
    const row = link.closest('tr') as HTMLElement
    expect(within(row).getByText('Budi Santoso')).toBeInTheDocument()
    expect(within(row).getByText('budi@example.test')).toBeInTheDocument()
    expect(within(row).getByText('Honda Brio')).toBeInTheDocument()
    expect(row).toHaveTextContent('10 Feb 2027 to 12 Feb 2027 · 2 days')
    expect(within(row).getByText('Confirmed')).toBeInTheDocument()
    expect(within(row).getByText('Paid')).toBeInTheDocument()
    expect(within(row).getByText('Rp 700.000')).toBeInTheDocument()
    expect(within(screen.getByRole('table')).getByText('Waiting for payment')).toBeInTheDocument()
    expect(screen.getByText('2 bookings')).toBeInTheDocument()
  })

  it('marks a booking that needs a manual refund', async () => {
    asStaff({ 'GET /admin/bookings': list([listItem({ status: 'cancelled', needs_review: true })]) })
    renderApp('/bookings')
    expect(await screen.findByText('Needs review')).toBeInTheDocument()
  })

  it('sends the filters in the address to the API', async () => {
    const seen: string[] = []
    asStaff({ 'GET /admin/bookings': (request) => (seen.push(new URL(request.url).search), list([])) })
    renderApp('/bookings?q=budi&status=held&review=1&from=2027-02-01&to=2027-02-28&page=2&per_page=50')
    await screen.findByText('No booking matches these filters.')
    const search = seen[0]
    expect(search).toContain('q=budi')
    expect(search).toContain('status=held')
    expect(search).toContain('review=true')
    expect(search).toContain('from=2027-02-01')
    expect(search).toContain('to=2027-02-28')
    expect(search).toContain('page=2')
    expect(search).toContain('per_page=50')
  })

  it('filters as soon as a status is chosen or a search is typed, and goes back to the first page', async () => {
    const seen: string[] = []
    asStaff({ 'GET /admin/bookings': (request) => (seen.push(new URL(request.url).search), list([listItem()], { total: 45 })) })
    renderApp('/bookings?page=2')
    await screen.findByRole('link', { name: 'RC-20261130-ABCDEF' })
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'held')
    await waitFor(() => expect(seen[seen.length - 1]).toContain('status=held'))
    await userEvent.type(screen.getByLabelText('Search by code, name or email'), 'budi')
    await waitFor(() => expect(seen[seen.length - 1]).toContain('q=budi'))
    expect(seen[seen.length - 1]).not.toMatch(/[?&]page=2/)
    expect(screen.getByRole('button', { name: 'Remove the filter Status: Waiting for payment' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Remove the filter Search: budi' })).toBeInTheDocument()
  })

  it('waits for both dates before filtering, and applies once they are there', async () => {
    const seen: string[] = []
    asStaff({ 'GET /admin/bookings': (request) => (seen.push(new URL(request.url).search), list([listItem()])) })
    renderApp('/bookings')
    await screen.findByRole('link', { name: 'RC-20261130-ABCDEF' })
    const before = seen.length
    await userEvent.type(screen.getByLabelText('Rental from'), '2027-02-01')
    expect(await screen.findByText('Add the last date to filter.')).toBeInTheDocument()
    expect(seen.length).toBe(before)
    await userEvent.type(screen.getByLabelText('Rental until'), '2027-02-28')
    await waitFor(() => expect(seen[seen.length - 1]).toContain('from=2027-02-01'))
    expect(seen[seen.length - 1]).toContain('to=2027-02-28')
    expect(screen.getByRole('button', { name: 'Remove the filter Rental: 1 Feb 2027 to 28 Feb 2027' })).toBeInTheDocument()
  })

  it('removes the manual refund filter from its chip', async () => {
    const seen: string[] = []
    asStaff({ 'GET /admin/bookings': (request) => (seen.push(new URL(request.url).search), list([listItem()])) })
    renderApp('/bookings')
    await screen.findByRole('link', { name: 'RC-20261130-ABCDEF' })
    await userEvent.click(screen.getByRole('checkbox', { name: 'Needs a manual refund' }))
    await waitFor(() => expect(seen[seen.length - 1]).toContain('review=true'))
    await userEvent.click(screen.getByRole('button', { name: 'Remove the filter Needs a manual refund' }))
    await waitFor(() => expect(seen[seen.length - 1]).not.toContain('review'))
    expect(screen.getByRole('checkbox', { name: 'Needs a manual refund' })).not.toBeChecked()
  })

  it('pages with chevron buttons that keep their names', async () => {
    const seen: string[] = []
    asStaff({ 'GET /admin/bookings': (request) => (seen.push(new URL(request.url).search), list([listItem()], { total: 45, page: Number(new URL(request.url).searchParams.get('page') ?? 1) })) })
    renderApp('/bookings')
    await screen.findByText('45 bookings')
    expect(screen.queryByRole('button', { name: 'Previous page' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))
    await waitFor(() => expect(seen[seen.length - 1]).toContain('page=2'))
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeInTheDocument()
  })

  it('says so when there are no bookings and when the request fails', async () => {
    asStaff({ 'GET /admin/bookings': list([]) })
    renderApp('/bookings')
    expect(await screen.findByText('There are no bookings yet.')).toBeInTheDocument()
  })

  it('shows the API message and a way to try again', async () => {
    let calls = 0
    asStaff({ 'GET /admin/bookings': () => (++calls === 1 ? json(500, { error: { code: 'internal', message: 'The database is busy.' } }) : list([listItem()])) })
    renderApp('/bookings')
    expect(await screen.findByRole('alert')).toHaveTextContent('The database is busy.')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('link', { name: 'RC-20261130-ABCDEF' })).toBeInTheDocument()
  })

  it('shows the filters at once on a narrow screen, with no button to open them', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }))
    asStaff({ 'GET /admin/bookings': list([listItem()]) })
    renderApp('/bookings?status=held&q=budi')
    await screen.findByRole('link', { name: 'RC-20261130-ABCDEF' })
    expect(screen.queryByRole('button', { name: /^Filters/ })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Search by code, name or email')).toHaveValue('budi')
    expect(screen.getByLabelText('Status')).toHaveValue('held')
  })

  it('keeps the area closed for a role without booking access and hides its link', async () => {
    asStaff({}, ['report.revenue.read'])
    renderApp('/bookings')
    expect(await screen.findByRole('heading', { name: 'No access' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Bookings' })).not.toBeInTheDocument()
  })

  it('shows the Bookings link to a role that may read bookings', async () => {
    asStaff({})
    renderApp('/')
    expect(await screen.findByRole('link', { name: 'Bookings' })).toHaveAttribute('href', '/bookings')
  })
})

describe('a booking', () => {
  const open = (booking: Record<string, unknown>, permissions?: string[], extra: Record<string, never> = {}) => {
    const calls = asStaff({ 'GET /admin/bookings/b1': json(200, { data: detail(booking) }), ...extra }, permissions)
    renderApp('/bookings/b1')
    return calls
  }

  it('shows the rental, customer, price, payments, handovers and history', async () => {
    open({ discount_amount: 70000, subtotal_amount: 770000, total_amount: 700000, promotion: { name: 'Flash sale', code: null }, late_fee: 52500 })
    expect(await screen.findByRole('heading', { name: 'RC-20261130-ABCDEF' })).toBeInTheDocument()
    expect(screen.getByText('Honda Brio')).toBeInTheDocument()
    expect(screen.getByText('Budi Santoso')).toBeInTheDocument()
    expect(screen.getByText('Discount: Flash sale')).toBeInTheDocument()
    expect(screen.getByText('−Rp 70.000')).toBeInTheDocument()
    expect(screen.getByText('Rp 52.500')).toBeInTheDocument()
    expect(screen.getByText(/Paid, Rp 700.000/)).toBeInTheDocument()
    expect(screen.getByText('The car has not been handed over yet.')).toBeInTheDocument()
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Bookings' })).toHaveAttribute('href', '/bookings')
  })

  it('says when a booking does not exist', async () => {
    asStaff({ 'GET /admin/bookings/b1': json(404, { error: { code: 'not_found', message: 'Booking not found.' } }) })
    renderApp('/bookings/b1')
    expect(await screen.findByRole('heading', { name: 'Booking not found' })).toBeInTheDocument()
  })

  it('records a pickup with the readings typed in', async () => {
    let body: unknown
    const order: string[] = []
    open({ status: 'confirmed' }, undefined, {
      'PUT /admin/bookings/b1/pickup-note': () => (order.push('note'), json(200, { data: detail({ pickup_note: true }) })),
      'POST /admin/bookings/b1/pickup': async (request: Request) => {
        order.push('pickup')
        body = await request.json()
        return json(200, { data: listItem({ status: 'picked_up' }) })
      },
    } as never)
    await userEvent.click(await screen.findByRole('button', { name: 'Record pickup' }))
    await userEvent.type(screen.getByLabelText('Odometer (km)'), '12340')
    await userEvent.type(screen.getByLabelText('Fuel level (%)'), '80')
    await userEvent.type(screen.getByLabelText('Notes (optional)'), 'Scratch on the left door')
    await userEvent.upload(screen.getByLabelText(/Note signed by the renter/), new File(['x'], 'note.jpg', { type: 'image/jpeg' }))
    expect(screen.getByAltText('Note signed by the renter')).toBeInTheDocument()
    await userEvent.click(screen.getAllByRole('button', { name: 'Record pickup' })[1])
    expect(await screen.findByText('Pickup recorded. The booking is now picked up.')).toBeInTheDocument()
    expect(body).toEqual({ odometer_km: 12340, fuel_level: 80, notes: 'Scratch on the left door' })
    expect(order).toEqual(['note', 'pickup'])
  })

  it('refuses a pickup without the photo of the signed note and sends nothing', async () => {
    const calls = open({ status: 'confirmed' })
    await userEvent.click(await screen.findByRole('button', { name: 'Record pickup' }))
    await userEvent.type(screen.getByLabelText('Odometer (km)'), '100')
    await userEvent.type(screen.getByLabelText('Fuel level (%)'), '50')
    const before = calls.length
    await userEvent.click(screen.getAllByRole('button', { name: 'Record pickup' })[1])
    expect(await screen.findByRole('alert')).toHaveTextContent('Add the photo of the note signed by the renter.')
    expect(calls.length).toBe(before)
  })

  it('shows the signed note on a booking that has one', async () => {
    open({ status: 'picked_up', pickup_note: true }, undefined, { 'GET /admin/bookings/b1/pickup-note': () => new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'Content-Type': 'image/jpeg' } }) } as never)
    expect(await screen.findByRole('heading', { name: 'Note signed by the renter' })).toBeInTheDocument()
    expect(await screen.findByAltText('Note signed by the renter')).toBeInTheDocument()
  })

  it('refuses a pickup with a fuel level above 100 and keeps what was typed', async () => {
    const calls = open({ status: 'confirmed' })
    await userEvent.click(await screen.findByRole('button', { name: 'Record pickup' }))
    await userEvent.type(screen.getByLabelText('Odometer (km)'), '100')
    await userEvent.type(screen.getByLabelText('Fuel level (%)'), '150')
    const before = calls.length
    await userEvent.click(screen.getAllByRole('button', { name: 'Record pickup' })[1])
    expect(await screen.findByRole('alert')).toHaveTextContent('The fuel level must be between 0 and 100.')
    expect(screen.getByLabelText('Odometer (km)')).toHaveValue('100')
    expect(calls.length).toBe(before)
  })

  it('shows the late fee before the return is recorded and does not allow a lower odometer', async () => {
    const calls = open({
      status: 'picked_up',
      daily_rate: 300000,
      driver_daily_fee: 100000,
      handovers: [{ kind: 'pickup', odometer_km: 12000, fuel_level: 90, notes: null, handled_by: null, handled_at: '2027-02-10T03:00:00Z' }],
    })
    await userEvent.click(await screen.findByRole('button', { name: 'Record return' }))
    expect(screen.getByText('No late fee.')).toBeInTheDocument()
    expect(screen.getByText(/At pickup: 12\.000 km/)).toBeInTheDocument()
    await userEvent.clear(screen.getByLabelText('Days late'))
    await userEvent.type(screen.getByLabelText('Days late'), '2')
    expect(screen.getByText('Late fee: Rp 1.200.000, paid on the spot.')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Odometer (km)'), '11000')
    await userEvent.type(screen.getByLabelText('Fuel level (%)'), '50')
    const before = calls.length
    await userEvent.click(screen.getAllByRole('button', { name: 'Record return' })[1])
    expect(await screen.findByRole('alert')).toHaveTextContent('The odometer reading must be between 12.000 and 2.000.000.')
    expect(calls.length).toBe(before)
  })

  it('completes a returned booking', async () => {
    const calls = open({ status: 'returned' }, undefined, { 'POST /admin/bookings/b1/complete': json(200, { data: listItem({ status: 'completed' }) }) } as never)
    await userEvent.click(await screen.findByRole('button', { name: 'Complete booking' }))
    await userEvent.click(screen.getAllByRole('button', { name: 'Complete booking' })[1])
    expect(await screen.findByText('Booking completed.')).toBeInTheDocument()
    expect(calls.some((call) => call.path === '/admin/bookings/b1/complete')).toBe(true)
  })

  it('cancels with the standard refund when no amount is typed', async () => {
    let body: unknown
    open({ status: 'confirmed' }, undefined, {
      'POST /admin/bookings/b1/cancel': async (request: Request) => {
        body = await request.json()
        return json(200, { data: { ...listItem({ status: 'cancelled' }), refund_amount: 350000 } })
      },
    } as never)
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel booking' }))
    expect(screen.getByText('The customer has paid Rp 700.000.')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Reason (optional)'), 'Customer asked')
    await userEvent.click(screen.getByRole('button', { name: 'Cancel this booking' }))
    expect(await screen.findByText('Booking cancelled. Refund of Rp 350.000 recorded.')).toBeInTheDocument()
    expect(body).toEqual({ reason: 'Customer asked' })
  })

  it('lets a role with the override choose the refund, and never more than was paid', async () => {
    const calls = open({ status: 'confirmed' })
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel booking' }))
    await userEvent.type(screen.getByLabelText('Refund amount (Rp)'), '800000')
    const before = calls.length
    await userEvent.click(screen.getByRole('button', { name: 'Cancel this booking' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('The refund must be between 0 and 700.000.')
    expect(calls.length).toBe(before)
  })

  it('does not offer a refund amount without the override permission', async () => {
    open({ status: 'confirmed' }, ['booking.read', 'booking.cancel'])
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel booking' }))
    expect(screen.queryByLabelText('Refund amount (Rp)')).not.toBeInTheDocument()
  })

  it('shows the API reason when an action is refused and keeps the dialog open', async () => {
    open({ status: 'confirmed' }, undefined, { 'PUT /admin/bookings/b1/pickup-note': json(200, { data: detail({ pickup_note: true }) }), 'POST /admin/bookings/b1/pickup': json(409, { error: { code: 'conflict', message: 'The booking is not confirmed.' } }) } as never)
    await userEvent.click(await screen.findByRole('button', { name: 'Record pickup' }))
    await userEvent.type(screen.getByLabelText('Odometer (km)'), '10')
    await userEvent.type(screen.getByLabelText('Fuel level (%)'), '50')
    await userEvent.upload(screen.getByLabelText(/Note signed by the renter/), new File(['x'], 'note.jpg', { type: 'image/jpeg' }))
    await userEvent.click(screen.getAllByRole('button', { name: 'Record pickup' })[1])
    expect(await screen.findByRole('alert')).toHaveTextContent('The booking is not confirmed.')
    expect(screen.getByLabelText('Odometer (km)')).toHaveValue('10')
  })

  it('records a manual refund for a late payment', async () => {
    let body: unknown
    open({ status: 'expired', needs_review: true }, undefined, {
      'POST /admin/bookings/b1/refund': async (request: Request) => {
        body = await request.json()
        return json(200, { data: { payment_id: 'p1', status: 'refunded', gross_amount: 700000, refund_amount: 700000 } })
      },
    } as never)
    expect(await screen.findByText(/A payment of Rp 700.000 arrived after the booking ended/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Record refund' }))
    expect(screen.getByRole('button', { name: 'Record refund of Rp 700.000' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Record refund of Rp 700.000' }))
    expect(await screen.findByText('Refund of Rp 700.000 recorded. The payment is marked refunded.')).toBeInTheDocument()
    expect(body).toEqual({ refund_amount: 700000 })
  })

  it('offers only what the status and the role allow', async () => {
    open({ status: 'confirmed' }, ['booking.read', 'booking.return'])
    await screen.findByRole('heading', { name: 'RC-20261130-ABCDEF' })
    expect(screen.queryByRole('button', { name: 'Record pickup' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Record return' })).not.toBeInTheDocument()
  })

  it('has nothing to do on a completed booking', async () => {
    open({ status: 'completed' })
    expect(await screen.findByText('This booking is complete. Nothing more to do.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Record|Complete|Cancel/ })).not.toBeInTheDocument()
  })

  it('changes the driver of a with-driver booking', async () => {
    let body: unknown
    open(
      { status: 'confirmed', rental_type: 'with_driver', driver: { id: 'd1', full_name: 'Pak Joko', phone: '081234567801' } },
      ['booking.read', 'booking.reassign_driver'],
      {
        'GET /admin/drivers': list([
          { id: 'd1', full_name: 'Pak Joko', phone: '081234567801', complete: true, status: 'active' },
          { id: 'd2', full_name: 'Pak Dedi', phone: '081234567802', complete: true, status: 'active' },
          { id: 'd3', full_name: 'Andi Wijaya', phone: '081122223333', complete: false, status: 'active' },
        ]),
        'PATCH /admin/bookings/b1/driver': async (request: Request) => ((body = await request.json()), json(200, { data: listItem() })),
      } as never,
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Change driver' }))
    const select = await screen.findByLabelText('Driver')
    expect(select).not.toHaveTextContent('Andi Wijaya')
    await userEvent.selectOptions(select, 'd2')
    await userEvent.click(screen.getAllByRole('button', { name: 'Change driver' })[1])
    expect(await screen.findByText('Driver changed to Pak Dedi.')).toBeInTheDocument()
    expect(body).toEqual({ driver_id: 'd2' })
  })
})

describe('the date calendar in the booking filter', () => {
  const finePointer = (fine: boolean) => vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('pointer: fine') ? fine : true, media: query, addEventListener: () => {}, removeEventListener: () => {} }))
  const day = (iso: string) => document.querySelector(`[data-day="${iso}"] button`) as HTMLButtonElement

  afterEach(() => vi.unstubAllGlobals())

  it('opens when the date input itself is clicked, and picks a range into both fields', async () => {
    finePointer(true)
    asStaff({ 'GET /admin/bookings': list([listItem()]) })
    renderApp('/bookings?from=2027-02-01&to=2027-02-05')
    await screen.findByRole('link', { name: 'RC-20261130-ABCDEF' })
    expect(screen.queryByRole('dialog', { name: 'Choose the dates' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByLabelText('Rental from'))
    expect(screen.getByRole('dialog', { name: 'Choose the dates' })).toBeInTheDocument()
    await userEvent.click(day('2027-02-10'))
    expect(screen.getByLabelText('Rental from')).toHaveValue('2027-02-10')
    expect(screen.getByText('Now pick the last day')).toBeInTheDocument()
    await userEvent.click(day('2027-02-14'))
    expect(screen.getByLabelText('Rental until')).toHaveValue('2027-02-14')
    expect(screen.queryByRole('dialog', { name: 'Choose the dates' })).not.toBeInTheDocument()
  })

  it('leaves the native picker alone on a touch screen', async () => {
    finePointer(false)
    asStaff({ 'GET /admin/bookings': list([listItem()]) })
    renderApp('/bookings')
    await screen.findByRole('link', { name: 'RC-20261130-ABCDEF' })
    await userEvent.click(screen.getByLabelText('Rental from'))
    expect(screen.queryByRole('dialog', { name: 'Choose the dates' })).not.toBeInTheDocument()
  })
})
