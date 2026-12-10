import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { asStaff, json, renderApp } from './test/helpers'

const car = (overrides: Record<string, unknown> = {}) => ({
  id: 'c1',
  slug: 'toyota-avanza-2022',
  plate_number: 'B 1234 ABC',
  brand: 'Toyota',
  model: 'Avanza',
  year: 2022,
  category: 'mpv',
  transmission: 'manual',
  seats: 7,
  fuel_type: 'petrol',
  daily_rate: 350000,
  driver_daily_fee: 150000,
  description: null,
  status: 'active',
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
  ...overrides,
})

const page = (cars: unknown[]) => json(200, { data: cars, meta: { page: 1, per_page: 20, total: cars.length } })

const detail = (overrides: Record<string, unknown> = {}) => json(200, { data: { ...car(), photos: [{ id: 'p1', url: 'https://img.test/1.jpg', position: 0 }], ...overrides } })

const manager = ['car.read', 'car.write', 'maintenance.write']

describe('the cars list', () => {
  it('shows each car with its price and status, and a link to edit it', async () => {
    asStaff({ 'GET /admin/cars': page([car(), car({ id: 'c2', brand: 'Honda', model: 'Brio', plate_number: 'D 9 XY', driver_daily_fee: 0, status: 'inactive' })]) }, manager)
    renderApp('/cars')
    const link = await screen.findByRole('link', { name: 'Toyota Avanza 2022' })
    expect(link).toHaveAttribute('href', '/cars/toyota-avanza-2022')
    expect(screen.getByText('B 1234 ABC')).toBeInTheDocument()
    expect(screen.getAllByText(/350\.000/)).toHaveLength(3)
    expect(screen.getByText(/500\.000/)).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Honda Brio 2022 on or off' })).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByRole('switch', { name: 'Toyota Avanza 2022 on or off' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('link', { name: 'New car' })).toHaveAttribute('href', '/cars/new')
  })

  it('has no add button for a role that may only look', async () => {
    asStaff({ 'GET /admin/cars': page([car()]) }, ['car.read'])
    renderApp('/cars')
    await screen.findByRole('link', { name: 'Toyota Avanza 2022' })
    expect(screen.queryByRole('link', { name: 'New car' })).not.toBeInTheDocument()
  })

  it('says so when no car matches', async () => {
    asStaff({ 'GET /admin/cars': page([]) }, manager)
    renderApp('/cars?q=zzz')
    expect(await screen.findByText('No car matches these filters.')).toBeInTheDocument()
  })

  it('is closed to a role without car access', async () => {
    asStaff({}, ['booking.read'])
    renderApp('/cars')
    expect(await screen.findByRole('heading', { name: 'No access' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Cars' })).not.toBeInTheDocument()
  })
})

describe('adding and editing a car', () => {
  it('asks for what is missing before calling the API', async () => {
    const calls = asStaff({}, manager)
    renderApp('/cars/new')
    await userEvent.click(await screen.findByRole('button', { name: 'Add car' }))
    expect(await screen.findByText(/Enter\ the\ brand\./)).toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText('Brand')).toHaveFocus())
    expect(screen.getByLabelText('Brand')).toHaveAttribute('aria-invalid', 'true')
    expect(calls.some((call) => call.method === 'POST' && call.path.startsWith('/admin') && call.path !== '/admin/activity')).toBe(false)
  })

  it('sends the car with its prices and opens it to add photos', async () => {
    let body: Record<string, unknown> | undefined
    asStaff(
      {
        'POST /admin/cars': async (request: Request) => {
          body = await request.json()
          return json(201, { data: car({ id: 'c9', slug: 'suzuki-ertiga-2026', ...body }) })
        },
        'GET /admin/cars/suzuki-ertiga-2026': detail({ id: 'c9', slug: 'suzuki-ertiga-2026', photos: [] }),
        'GET /admin/cars/c9/maintenance': json(200, { data: [] }),
      },
      manager,
    )
    renderApp('/cars/new')
    await userEvent.type(await screen.findByLabelText('Brand'), 'Suzuki')
    await userEvent.type(screen.getByLabelText('Model'), 'Ertiga')
    await userEvent.type(screen.getByLabelText('Plate number'), 'B 77 XYZ')
    await userEvent.type(screen.getByLabelText('Seats'), '7')
    await userEvent.type(screen.getByLabelText('Self-drive per day (Rp)'), '400000')
    expect(screen.getByText(/Customers see Rp\s?400\.000\/day self-drive \(24h\)\./)).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('With a driver per day (Rp, optional)'), '320000')
    expect(screen.getByText(/or Rp\s?320\.000\/day with a driver \(until 23:59\)/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Add car' }))
    expect(await screen.findByText('Car added. You can add photos for it below.')).toBeInTheDocument()
    expect(body).toMatchObject({ brand: 'Suzuki', model: 'Ertiga', plate_number: 'B 77 XYZ', seats: 7, daily_rate: 400000, with_driver_daily_rate: 320000, status: 'active', category: 'city' })
  })

  it('switches the car off from the top of the page and saves at once', async () => {
    let body: Record<string, unknown> | undefined
    asStaff(
      {
        'GET /admin/cars/toyota-avanza-2022': detail(),
        'GET /admin/cars/c1/maintenance': json(200, { data: [] }),
        'PATCH /admin/cars/c1': async (request: Request) => {
          body = await request.json()
          return json(200, { data: car({ ...body }) })
        },
      },
      manager,
    )
    renderApp('/cars/toyota-avanza-2022')
    const head = (await screen.findByRole('heading', { name: 'Toyota Avanza 2022' })).parentElement as HTMLElement
    expect(within(head).getByText('Active')).toBeInTheDocument()
    await userEvent.click(within(head).getByRole('switch', { name: 'Offered for rent on the storefront' }))
    expect(await screen.findByText(/switched off and no longer shows/)).toBeInTheDocument()
    expect(body).toEqual({ status: 'inactive' })
    expect(within(head).getByText('Inactive')).toBeInTheDocument()
    expect(screen.queryByRole('switch', { name: /Offered for rent/, hidden: false, checked: true })).not.toBeInTheDocument()
  })

  it('refuses a price that is not a whole number', async () => {
    asStaff({}, manager)
    renderApp('/cars/new')
    await userEvent.type(await screen.findByLabelText('Brand'), 'Suzuki')
    await userEvent.type(screen.getByLabelText('Model'), 'Ertiga')
    await userEvent.type(screen.getByLabelText('Plate number'), 'B 77 XYZ')
    await userEvent.type(screen.getByLabelText('Seats'), '7')
    await userEvent.type(screen.getByLabelText('Self-drive per day (Rp)'), '4x')
    await userEvent.click(screen.getByRole('button', { name: 'Add car' }))
    expect(await screen.findByText(/The self-drive price per day must be a whole number/)).toBeInTheDocument()
  })

  it('saves a changed price and shows what the API refuses', async () => {
    let body: Record<string, unknown> | undefined
    let first = true
    asStaff(
      {
        'GET /admin/cars/toyota-avanza-2022': detail(),
        'GET /admin/cars/c1/maintenance': json(200, { data: [] }),
        'PATCH /admin/cars/c1': async (request: Request) => {
          body = await request.json()
          if (first) {
            first = false
            return json(409, { error: { code: 'plate_taken', message: 'The plate number is already registered' } })
          }
          return json(200, { data: car({ ...body }) })
        },
      },
      manager,
    )
    renderApp('/cars/toyota-avanza-2022')
    const price = await screen.findByLabelText('Self-drive per day (Rp)')
    await userEvent.clear(price)
    await userEvent.type(price, '375000')
    await userEvent.click(screen.getByRole('button', { name: 'Save car' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('already registered')
    expect(screen.getByLabelText('Self-drive per day (Rp)')).toHaveValue('375000')
    await userEvent.click(screen.getByRole('button', { name: 'Save car' }))
    expect(await screen.findByText('Car saved.')).toBeInTheDocument()
    expect(body?.daily_rate).toBe(375000)
  })

  it('shows a car read-only to a role that may not write', async () => {
    asStaff({ 'GET /admin/cars/toyota-avanza-2022': detail(), 'GET /admin/cars/c1/maintenance': json(200, { data: [] }) }, ['car.read'])
    renderApp('/cars/toyota-avanza-2022')
    expect(await screen.findByLabelText('Brand')).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Save car' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Block these days' })).not.toBeInTheDocument()
  })

  it('tells when a car does not exist', async () => {
    asStaff({ 'GET /admin/cars/zzz': json(404, { error: { code: 'not_found', message: 'Car not found' } }) }, manager)
    renderApp('/cars/zzz')
    expect(await screen.findByRole('heading', { name: 'Car not found' })).toBeInTheDocument()
  })
})

describe('the photos and the maintenance of a car', () => {
  it('uploads photos and removes one after a question', async () => {
    const calls = asStaff(
      {
        'GET /admin/cars/toyota-avanza-2022': detail(),
        'GET /admin/cars/c1/maintenance': json(200, { data: [] }),
        'POST /admin/cars/c1/photos': json(201, { data: { id: 'p2', url: 'https://img.test/2.jpg', position: 1 } }),
        'DELETE /admin/cars/c1/photos/p1': json(204, null),
      },
      manager,
    )
    renderApp('/cars/toyota-avanza-2022')
    const photos = await screen.findByRole('region', { name: 'Photos' })
    expect(within(photos).getByText('Main photo')).toBeInTheDocument()
    const file = new File(['x'], 'rear.jpg', { type: 'image/jpeg' })
    await userEvent.upload(within(photos).getByLabelText('Add photos'), file)
    expect(await screen.findByText('Photo added.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'OK' }))
    expect(within(photos).getAllByRole('img')).toHaveLength(2)

    await userEvent.click(within(photos).getByRole('button', { name: 'Remove photo 1' }))
    expect(screen.getByRole('heading', { name: 'Remove this photo?' })).toBeInTheDocument()
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove photo' }))
    await waitFor(() => expect(within(photos).getAllByRole('img')).toHaveLength(1))
    expect(calls.some((call) => call.method === 'DELETE' && call.path === '/admin/cars/c1/photos/p1')).toBe(true)
  })

  it('refuses a file that is not an image before sending it', async () => {
    const calls = asStaff({ 'GET /admin/cars/toyota-avanza-2022': detail(), 'GET /admin/cars/c1/maintenance': json(200, { data: [] }) }, manager)
    renderApp('/cars/toyota-avanza-2022')
    const photos = await screen.findByRole('region', { name: 'Photos' })
    const input = within(photos).getByLabelText('Add photos')
    await userEvent.upload(input, new File(['x'], 'notes.pdf', { type: 'application/pdf' }), { applyAccept: false })
    expect(await within(photos).findByRole('alert')).toHaveTextContent('notes.pdf')
    expect(calls.some((call) => call.method === 'POST' && call.path.startsWith('/admin') && call.path !== '/admin/activity')).toBe(false)
  })

  it('lists the maintenance days and removes one after a question', async () => {
    let blocks = [{ id: 'm1', start_date: '2026-12-01', end_date: '2026-12-04', reason: 'Service', created_at: '2026-11-01T00:00:00Z' }]
    asStaff(
      {
        'GET /admin/cars/toyota-avanza-2022': detail(),
        'GET /admin/cars/c1/maintenance': () => json(200, { data: blocks }),
        'DELETE /admin/cars/c1/maintenance/m1': () => {
          blocks = []
          return json(204, null)
        },
      },
      manager,
    )
    renderApp('/cars/toyota-avanza-2022')
    expect(await screen.findByText('1 Dec 2026 to 4 Dec 2026')).toBeInTheDocument()
    expect(screen.getByText('Service')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Remove the block from 1 Dec 2026/ }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove block' }))
    expect(await screen.findByText('No maintenance is planned.')).toBeInTheDocument()
  })

  it('blocks days and shows why the API refused', async () => {
    let body: Record<string, unknown> | undefined
    asStaff(
      {
        'GET /admin/cars/toyota-avanza-2022': detail(),
        'GET /admin/cars/c1/maintenance': json(200, { data: [] }),
        'POST /admin/cars/c1/maintenance': async (request: Request) => {
          body = await request.json()
          return json(409, { error: { code: 'car_unavailable', message: 'The car has active bookings in this range' } })
        },
      },
      manager,
    )
    renderApp('/cars/toyota-avanza-2022')
    await screen.findByText('No maintenance is planned.')
    await userEvent.click(screen.getByRole('button', { name: 'Block these days' }))
    expect(await screen.findByText(/Pick the first day and the day the car is back/)).toBeInTheDocument()
    expect(body).toBeUndefined()
    await userEvent.type(screen.getByLabelText('First day'), '2026-12-01')
    await userEvent.type(screen.getByLabelText('Back in service on'), '2026-12-03')
    await userEvent.type(screen.getByLabelText('Reason (optional)'), 'Brakes')
    await userEvent.click(screen.getByRole('button', { name: 'Block these days' }))
    expect(await screen.findByText('The car has active bookings in this range')).toBeInTheDocument()
    expect(body).toEqual({ start_date: '2026-12-01', end_date: '2026-12-03', reason: 'Brakes' })
  })
})

describe('deleting cars', () => {
  it('selects cars, asks first, and reports the one that bookings used as kept', async () => {
    let body: { ids: string[] } | undefined
    asStaff(
      {
        'GET /admin/cars': page([car(), car({ id: 'c2', slug: 'honda-brio-2023', brand: 'Honda', model: 'Brio' })]),
        'POST /admin/cars/delete': async (request: Request) => {
          body = await request.json()
          return json(200, { data: { deleted: ['c1'], skipped: ['c2'] } })
        },
      },
      manager,
    )
    renderApp('/cars')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Select Toyota Avanza 2022' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Honda Brio 2022' }))
    expect(screen.getByText('2 selected')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Delete 2' }))
    expect(screen.getByRole('heading', { name: 'Delete 2 cars?' })).toBeInTheDocument()
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete 2 cars' }))
    expect(await screen.findByText(/1 car deleted\. Kept because bookings used it: Honda Brio/)).toBeInTheDocument()
    expect(body).toEqual({ ids: ['c1', 'c2'] })
  })

  it('deletes one car from the menu of its row, after the same question', async () => {
    let body: { ids: string[] } | undefined
    asStaff(
      {
        'GET /admin/cars': page([car(), car({ id: 'c2', slug: 'honda-brio-2023', brand: 'Honda', model: 'Brio' })]),
        'POST /admin/cars/delete': async (request: Request) => {
          body = await request.json()
          return json(200, { data: { deleted: ['c2'], skipped: [] } })
        },
      },
      manager,
    )
    renderApp('/cars')
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for Honda Brio 2022' }))
    expect(screen.getByRole('menuitem', { name: 'Edit' })).toHaveAttribute('href', '/cars/honda-brio-2023')
    await userEvent.click(screen.getByRole('menuitem', { name: 'Delete' }))
    expect(screen.getByRole('heading', { name: 'Delete 1 car?' })).toBeInTheDocument()
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete 1 car' }))
    expect(await screen.findByText('1 car deleted.')).toBeInTheDocument()
    expect(body).toEqual({ ids: ['c2'] })
  })

  it('offers View, not Delete, in the row menu of a role that may only look', async () => {
    asStaff({ 'GET /admin/cars': page([car()]) }, ['car.read'])
    renderApp('/cars')
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for Toyota Avanza 2022' }))
    expect(screen.getByRole('menuitem', { name: 'View' })).toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: 'Delete' })).not.toBeInTheDocument()
  })

  it('switches a car on or off from its row without leaving the list', async () => {
    let body: unknown
    asStaff(
      {
        'GET /admin/cars': page([car()]),
        'PATCH /admin/cars/c1': async (request: Request) => {
          body = await request.json()
          return json(200, { data: car({ status: 'inactive' }) })
        },
      },
      manager,
    )
    renderApp('/cars')
    await userEvent.click(await screen.findByRole('switch', { name: 'Toyota Avanza 2022 on or off' }))
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Toyota Avanza 2022 on or off' })).toHaveAttribute('aria-checked', 'false'))
    expect(body).toEqual({ status: 'inactive' })
  })

  it('has no checkboxes for a role that may only look', async () => {
    asStaff({ 'GET /admin/cars': page([car()]) }, ['car.read'])
    renderApp('/cars')
    await screen.findByRole('link', { name: 'Toyota Avanza 2022' })
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })

  it('deletes one car from its page and goes back to the list with a note', async () => {
    const calls = asStaff(
      {
        'GET /admin/cars/toyota-avanza-2022': detail(),
        'GET /admin/cars/c1/maintenance': json(200, { data: [] }),
        'DELETE /admin/cars/c1': json(204, null),
        'GET /admin/cars': page([]),
      },
      manager,
    )
    renderApp('/cars/toyota-avanza-2022')
    await userEvent.click(await screen.findByRole('button', { name: 'Delete car' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete car' }))
    expect(await screen.findByText('Toyota Avanza 2022 deleted.')).toBeInTheDocument()
    expect(calls.some((call) => call.method === 'DELETE' && call.path === '/admin/cars/c1')).toBe(true)
  })

  it('shows why a car could not be deleted and stays on its page', async () => {
    asStaff(
      {
        'GET /admin/cars/toyota-avanza-2022': detail(),
        'GET /admin/cars/c1/maintenance': json(200, { data: [] }),
        'DELETE /admin/cars/c1': json(409, { error: { code: 'car_used', message: 'Bookings used this car, so it cannot be deleted. Switch it off instead' } }),
      },
      manager,
    )
    renderApp('/cars/toyota-avanza-2022')
    await userEvent.click(await screen.findByRole('button', { name: 'Delete car' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete car' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Bookings used this car')
    expect(screen.getByRole('heading', { name: 'Toyota Avanza 2022' })).toBeInTheDocument()
  })

  it('offers no delete to a role that may not write', async () => {
    asStaff({ 'GET /admin/cars/toyota-avanza-2022': detail(), 'GET /admin/cars/c1/maintenance': json(200, { data: [] }) }, ['car.read'])
    renderApp('/cars/toyota-avanza-2022')
    await screen.findByLabelText('Brand')
    expect(screen.queryByRole('button', { name: 'Delete car' })).not.toBeInTheDocument()
  })
})

describe('the filters of the cars list', () => {
  it('shows each active filter as a chip that removes only itself, and a way to clear all', async () => {
    asStaff({ 'GET /admin/cars': page([car()]) }, manager)
    renderApp('/cars?category=luxury&status=active')
    const chips = await screen.findByRole('group', { name: 'Active filters' })
    expect(within(chips).getByRole('button', { name: 'Remove the filter Type: Luxury' })).toBeInTheDocument()
    expect(within(chips).getByRole('button', { name: 'Remove the filter Status: Active' })).toBeInTheDocument()
    await userEvent.click(within(chips).getByRole('button', { name: 'Remove the filter Type: Luxury' }))
    expect(screen.getByLabelText('Type')).toHaveValue('')
    expect(screen.getByLabelText('Status')).toHaveValue('active')
    expect(screen.queryByRole('button', { name: 'Clear all' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Remove the filter Status: Active' }))
    expect(screen.queryByRole('group', { name: 'Active filters' })).not.toBeInTheDocument()
  })

  it('clears every filter at once', async () => {
    asStaff({ 'GET /admin/cars': page([car()]) }, manager)
    renderApp('/cars?q=avanza&status=inactive')
    await userEvent.click(await screen.findByRole('button', { name: 'Clear all' }))
    expect(screen.getByLabelText('Search by name or plate')).toHaveValue('')
    expect(screen.queryByRole('group', { name: 'Active filters' })).not.toBeInTheDocument()
  })

  it('filters as soon as a type is chosen', async () => {
    asStaff({ 'GET /admin/cars': page([car()]) }, manager)
    renderApp('/cars')
    await userEvent.selectOptions(await screen.findByLabelText('Type'), 'luxury')
    expect(await screen.findByRole('button', { name: 'Remove the filter Type: Luxury' })).toBeInTheDocument()
  })
})
