import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { asStaff, json, renderApp } from './test/helpers'

const promo = (overrides: Record<string, unknown> = {}) => ({
  id: 'p1',
  code: null,
  name: 'Year-end sale',
  discount_type: 'percent',
  discount_value: 15,
  starts_at: '2026-11-01T00:00:00Z',
  ends_at: null,
  max_redemptions: null,
  min_days: null,
  scope: 'all',
  categories: [],
  cars: [],
  combinable: false,
  status: 'active',
  flash_sale: false,
  redeemed: 0,
  live: true,
  banner: null,
  created_at: '2026-11-01T00:00:00Z',
  ...overrides,
})

const banner = (overrides: Record<string, unknown> = {}) => ({ title: 'Year-end rates', text: 'Book early.', link: '/?category=suv', link_label: 'See SUVs', position: 1, status: 'active', ...overrides })

const list = (items: unknown[], meta: Record<string, number> = {}) => json(200, { data: items, meta: { page: 1, per_page: 20, total: items.length, ...meta } })

const permissions = ['promotion.manage']

describe('the Promotions area', () => {
  it('shows its link only to a role that may manage promotions, and closes the page to the others', async () => {
    asStaff({}, ['booking.read'])
    renderApp('/promotions')
    expect(await screen.findByRole('heading', { name: 'No access' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Promotions' })).not.toBeInTheDocument()
  })

  it('has the link for a role with the permission', async () => {
    asStaff({}, permissions)
    renderApp('/')
    expect(await screen.findByRole('link', { name: 'Promotions' })).toHaveAttribute('href', '/promotions')
  })
})

describe('the promotion list', () => {
  it('shows each promotion with its discount, period, phase and banner state', async () => {
    asStaff(
      {
        'GET /admin/promotions': list([
          promo({ banner: banner() }),
          promo({ id: 'p2', name: 'Fixed off', discount_type: 'fixed', discount_value: 50000, live: false, status: 'inactive', banner: banner({ status: 'inactive' }) }),
          promo({ id: 'p3', name: 'Later', live: false, starts_at: '2999-01-01T00:00:00Z' }),
          promo({ id: 'p4', name: 'Over', live: false, ends_at: '2020-01-01T00:00:00Z' }),
          promo({ id: 'p5', name: 'Capped', live: false, max_redemptions: 5, redeemed: 5 }),
        ]),
      },
      permissions,
    )
    renderApp('/promotions')
    const rows = (await screen.findAllByRole('row')).slice(1)
    expect(within(rows[0]).getByRole('link', { name: 'Year-end sale' })).toHaveAttribute('href', '/promotions/p1')
    expect(within(rows[0]).getByText('15%')).toBeInTheDocument()
    expect(within(rows[0]).getByRole('switch', { name: 'Year-end sale on or off' })).toHaveAttribute('aria-checked', 'true')
    expect(rows[0].querySelectorAll('td')[5]).toHaveTextContent('On')
    expect(within(rows[0]).getByText('Regular promotion')).toBeInTheDocument()
    expect(within(rows[0]).getByText('All cars')).toBeInTheDocument()
    expect(within(rows[1]).getByText('Rp 50.000')).toBeInTheDocument()
    expect(within(rows[1]).getByRole('switch', { name: /on or off/ })).toHaveAttribute('aria-checked', 'false')
    expect(rows[1].querySelectorAll('td')[5]).toHaveTextContent('Off')
    expect(within(rows[2]).getByText('Scheduled')).toBeInTheDocument()
    expect(within(rows[2]).getByText('None')).toBeInTheDocument()
    expect(within(rows[3]).getByText('Ended')).toBeInTheDocument()
    expect(within(rows[4]).getByText('Used up')).toBeInTheDocument()
    expect(rows[4].querySelectorAll('td')[3]).toHaveTextContent('5')
    expect(rows[4].querySelectorAll('td')[4]).toHaveTextContent('5')
    expect(rows[0].querySelectorAll('td')[3]).toHaveTextContent('0')
    expect(rows[0].querySelectorAll('td')[4]).toHaveTextContent('No limit')
  })

  it('sends the filters to the API and offers a way to start a new promotion', async () => {
    const seen: string[] = []
    asStaff({ 'GET /admin/promotions': (request) => (seen.push(new URL(request.url).search), list([])) }, permissions)
    renderApp('/promotions?q=sale&status=active&page=2')
    expect(await screen.findByText('No promotion matches these filters.')).toBeInTheDocument()
    expect(seen[0]).toContain('q=sale')
    expect(seen[0]).toContain('status=active')
    expect(seen[0]).toContain('page=2')
    expect(screen.getByRole('link', { name: 'New promotion' })).toHaveAttribute('href', '/promotions/new')
  })

  it('says so when there are none', async () => {
    asStaff({ 'GET /admin/promotions': list([]) }, permissions)
    renderApp('/promotions')
    expect(await screen.findByText('There are no promotions yet.')).toBeInTheDocument()
  })
})

describe('deleting promotions', () => {
  const three = () => [promo(), promo({ id: 'p2', name: 'Voucher', code: 'HELLO10' }), promo({ id: 'p3', name: 'Later' })]

  it('selects rows, shows the count and clears the selection', async () => {
    asStaff({ 'GET /admin/promotions': list(three()) }, permissions)
    renderApp('/promotions')
    expect(await screen.findByText('3 promotions')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Delete/ })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Year-end sale' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Voucher' }))
    expect(screen.getByText('2 selected')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete 2' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Clear selection' }))
    expect(screen.getByText('3 promotions')).toBeInTheDocument()
  })

  it('selects every row on the page from the header checkbox', async () => {
    asStaff({ 'GET /admin/promotions': list(three()) }, permissions)
    renderApp('/promotions')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Select all promotions on this page' }))
    expect(screen.getByText('3 selected')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select all promotions on this page' }))
    expect(screen.getByText('3 promotions')).toBeInTheDocument()
  })

  it('names what it will delete, then deletes and says what it kept', async () => {
    let body: unknown
    let reads = 0
    asStaff(
      {
        'GET /admin/promotions': () => (reads++, list(reads === 1 ? three() : [promo({ id: 'p2', name: 'Voucher', code: 'HELLO10' })])),
        'POST /admin/promotions/delete': async (request: Request) => {
          body = await request.json()
          return json(200, { data: { deleted: ['p1'], skipped: ['p2'] } })
        },
      },
      permissions,
    )
    renderApp('/promotions')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Select Year-end sale' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Voucher' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete 2' }))
    expect(screen.getByRole('heading', { name: 'Delete 2 promotions?' })).toBeInTheDocument()
    expect(body).toBeUndefined()
    await userEvent.click(screen.getByRole('button', { name: 'Delete 2 promotions' }))
    expect(await screen.findByText(/1 promotion deleted\. Kept because bookings used it: Voucher/)).toBeInTheDocument()
    expect(body).toEqual({ ids: ['p1', 'p2'] })
    expect(await screen.findByText('1 promotion')).toBeInTheDocument()
  })

  it('deletes nothing when the question is answered with Keep them', async () => {
    const calls = asStaff({ 'GET /admin/promotions': list(three()) }, permissions)
    renderApp('/promotions')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Select Later' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete 1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Keep them' }))
    expect(calls.some((call) => call.path === '/admin/promotions/delete')).toBe(false)
    expect(screen.getByText('1 selected')).toBeInTheDocument()
  })

  it('shows the API reason when deleting fails', async () => {
    asStaff({ 'GET /admin/promotions': list(three()), 'POST /admin/promotions/delete': json(403, { error: { code: 'forbidden', message: 'Not allowed' } }) }, permissions)
    renderApp('/promotions')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Select Later' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete 1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete 1 promotion' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Not allowed')
  })

  it('goes back a page when the last row of a page is deleted, and sends the page size', async () => {
    const seen: string[] = []
    asStaff(
      {
        'GET /admin/promotions': (request) => (seen.push(new URL(request.url).search), list([promo()], { page: 2, total: 21 })),
        'POST /admin/promotions/delete': json(200, { data: { deleted: ['p1'], skipped: [] } }),
      },
      permissions,
    )
    renderApp('/promotions?page=2&per_page=50')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Select Year-end sale' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete 1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete 1 promotion' }))
    await screen.findByText(/1 promotion deleted/)
    expect(seen[0]).toContain('per_page=50')
    await vi.waitFor(() => expect(seen.at(-1)).not.toContain('page=2'))
  })

  it('changes the page size from the list header and returns to the first page', async () => {
    const seen: string[] = []
    asStaff({ 'GET /admin/promotions': (request) => (seen.push(new URL(request.url).search), list([promo()])) }, permissions)
    renderApp('/promotions?page=3')
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Per page' }), '50')
    await vi.waitFor(() => expect(seen.at(-1)).toContain('per_page=50'))
    expect(seen.at(-1)).not.toContain('page=3')
  })
})

describe('switching a promotion on and off', () => {
  it('switches one on straight from the list', async () => {
    let body: unknown
    asStaff(
      {
        'GET /admin/promotions': list([promo({ status: 'inactive', live: false })]),
        'PATCH /admin/promotions/p1': async (request: Request) => {
          body = await request.json()
          return json(200, { data: promo() })
        },
      },
      permissions,
    )
    renderApp('/promotions')
    const toggle = await screen.findByRole('switch', { name: 'Year-end sale on or off' })
    expect(toggle).toHaveAttribute('aria-checked', 'false')
    await userEvent.click(toggle)
    expect(screen.getByRole('switch', { name: 'Year-end sale on or off' })).toHaveAttribute('aria-checked', 'true')
    expect(body).toEqual({ status: 'active' })
  })

  it('asks first before switching one off, and says what it changes', async () => {
    let body: unknown
    asStaff(
      {
        'GET /admin/promotions': list([promo()]),
        'PATCH /admin/promotions/p1': async (request: Request) => {
          body = await request.json()
          return json(200, { data: promo({ status: 'inactive', live: false }) })
        },
      },
      permissions,
    )
    renderApp('/promotions')
    await userEvent.click(await screen.findByRole('switch', { name: 'Year-end sale on or off' }))
    expect(screen.getByRole('heading', { name: 'Switch off Year-end sale?' })).toBeInTheDocument()
    expect(screen.getByText(/Bookings already made keep what they got/)).toBeInTheDocument()
    expect(body).toBeUndefined()
    await userEvent.click(screen.getByRole('button', { name: 'Switch off promotion' }))
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Year-end sale on or off' })).toHaveAttribute('aria-checked', 'false'))
    expect(body).toEqual({ status: 'inactive' })
  })

  it('leaves it on when the question is answered with Keep it on', async () => {
    const calls = asStaff({ 'GET /admin/promotions': list([promo()]) }, permissions)
    renderApp('/promotions')
    await userEvent.click(await screen.findByRole('switch', { name: 'Year-end sale on or off' }))
    await userEvent.click(screen.getByRole('button', { name: 'Keep it on' }))
    expect(calls.some((call) => call.method === 'PATCH')).toBe(false)
    expect(screen.getByRole('switch', { name: 'Year-end sale on or off' })).toHaveAttribute('aria-checked', 'true')
  })

  it('shows the API reason when switching fails', async () => {
    asStaff({ 'GET /admin/promotions': list([promo({ status: 'inactive', live: false })]), 'PATCH /admin/promotions/p1': json(500, { error: { code: 'internal', message: 'Something went wrong on our side' } }) }, permissions)
    renderApp('/promotions')
    await userEvent.click(await screen.findByRole('switch', { name: 'Year-end sale on or off' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong on our side')
    expect(screen.getByRole('switch', { name: 'Year-end sale on or off' })).toHaveAttribute('aria-checked', 'false')
  })

  it('has the same switch on the promotion page, and a switch on the new form that decides its first state', async () => {
    let body: unknown
    asStaff({ 'GET /admin/promotions/p1': json(200, { data: promo() }), 'POST /admin/promotions': async (request: Request) => ((body = await request.json()), json(201, { data: promo({ id: 'p1', status: 'inactive', live: false }) })) }, permissions)
    renderApp('/promotions/p1')
    expect(await screen.findByRole('switch', { name: 'Year-end sale on or off' })).toHaveAttribute('aria-checked', 'true')
    cleanup()
    renderApp('/promotions/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Later')
    await userEvent.type(screen.getByLabelText('Discount (%)'), '10')
    await userEvent.click(screen.getByRole('switch', { name: 'Switch on right away' }))
    await userEvent.click(screen.getByRole('button', { name: 'Create promotion' }))
    await screen.findByText('Promotion created. You can add a banner for it below.')
    expect(body).toMatchObject({ status: 'inactive' })
  })
})

describe('creating a promotion', () => {
  it('sends the form and opens the new promotion with a note about banners', async () => {
    let body: unknown
    asStaff(
      {
        'POST /admin/promotions': async (request: Request) => {
          body = await request.json()
          return json(201, { data: promo({ id: 'p9', name: 'Weekend', code: 'WEEKEND', discount_value: 20 }) })
        },
        'GET /admin/promotions/p9': json(200, { data: promo({ id: 'p9', name: 'Weekend', code: 'WEEKEND', discount_value: 20 }) }),
      },
      ['voucher.manage'],
    )
    renderApp('/vouchers/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Weekend')
    await userEvent.type(screen.getByLabelText('Voucher code'), 'WEEKEND')
    await userEvent.type(screen.getByLabelText('Discount (%)'), '20')
    await userEvent.type(screen.getByLabelText('Minimum days (optional)'), '2')
    await userEvent.selectOptions(screen.getByLabelText('Applies to'), 'selected')
    await userEvent.click(screen.getByRole('checkbox', { name: 'SUV' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'MPV' }))
    await userEvent.click(screen.getByRole('button', { name: 'Create voucher' }))
    expect(await screen.findByText('Voucher created. You can add a banner for it below.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Weekend' })).toBeInTheDocument()
    expect(body).toEqual({ name: 'Weekend', code: 'WEEKEND', discount_type: 'percent', discount_value: 20, min_days: 2, scope: 'selected', categories: ['suv', 'mpv'], status: 'active', flash_sale: false, combinable: false })
  })

  it('checks the form before calling the API', async () => {
    const calls = asStaff({}, permissions)
    renderApp('/promotions/new')
    await screen.findByLabelText('Name')
    const before = calls.length
    await userEvent.click(screen.getByRole('button', { name: 'Create promotion' }))
    expect(await screen.findByText(/Enter\ a\ name\./)).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Name'), 'X')
    await userEvent.type(screen.getByLabelText('Discount (%)'), '150')
    await userEvent.click(screen.getByRole('button', { name: 'Create promotion' }))
    expect(await screen.findByText(/A\ percent\ discount\ cannot\ be\ above\ 100\./)).toBeInTheDocument()
    await userEvent.selectOptions(screen.getByLabelText('Discount type'), 'fixed')
    await userEvent.clear(screen.getByLabelText('Discount (Rp)'))
    await userEvent.type(screen.getByLabelText('Discount (Rp)'), '50000')
    await userEvent.type(screen.getByLabelText('Starts (optional)'), '2026-12-10T10:00')
    await userEvent.type(screen.getByLabelText('Ends (optional)'), '2026-12-01T10:00')
    await userEvent.click(screen.getByRole('button', { name: 'Create promotion' }))
    expect(await screen.findByText(/The\ end\ must\ be\ after\ the\ start\./)).toBeInTheDocument()
    expect(calls.length).toBe(before)
  })

  it('shows the API reason, such as a code that is taken, and keeps the form', async () => {
    asStaff({ 'POST /admin/promotions': json(409, { error: { code: 'code_taken', message: 'Another promotion already uses this code' } }) }, ['voucher.manage'])
    renderApp('/vouchers/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Dup')
    await userEvent.type(screen.getByLabelText('Voucher code'), 'TAKEN')
    await userEvent.type(screen.getByLabelText('Discount (%)'), '10')
    await userEvent.click(screen.getByRole('button', { name: 'Create voucher' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Another promotion already uses this code')
    expect(screen.getByLabelText('Voucher code')).toHaveValue('TAKEN')
  })
})

describe('editing a promotion', () => {
  const open = (item = promo(), extra: Record<string, never> = {}) => {
    asStaff({ 'GET /admin/promotions/p1': json(200, { data: item }), ...extra }, permissions)
    renderApp('/promotions/p1')
  }

  it('shows the cars a promotion is for, and sends them back when it is saved', async () => {
    let body: unknown
    const cars = [
      { id: '11111111-1111-4111-8111-111111111111', name: 'Toyota Agya 2021', plate_number: 'B 1 AGY' },
      { id: '22222222-2222-4222-8222-222222222222', name: 'Toyota Camry 2022', plate_number: 'B 2 CMY' },
    ]
    open(promo({ scope: 'selected', cars, max_redemptions: 10 }), {
      'PUT /admin/promotions/p1': async (request: Request) => {
        body = await request.json()
        return json(200, { data: promo({ name: 'Renamed', scope: 'selected', cars, max_redemptions: 10 }) })
      },
      'GET /admin/promotions/cars': json(200, { data: cars }),
    } as never)
    const name = await screen.findByLabelText('Name')
    expect(screen.getByLabelText('Applies to')).toHaveValue('selected')
    const chosen = screen.getByRole('group', { name: 'Chosen cars' })
    expect(within(chosen).getByRole('button', { name: 'Remove the car Toyota Agya 2021' })).toBeInTheDocument()
    await userEvent.clear(name)
    await userEvent.type(name, 'Renamed')
    await userEvent.click(screen.getByRole('button', { name: 'Save promotion' }))
    expect(await screen.findByText('Promotion saved.')).toBeInTheDocument()
    expect(body).toMatchObject({ name: 'Renamed', scope: 'selected', car_ids: cars.map((car) => car.id), max_redemptions: 10, discount_value: 15 })
    expect(body).not.toHaveProperty('categories')
  })

  it('says when a promotion does not exist', async () => {
    asStaff({ 'GET /admin/promotions/p1': json(404, { error: { code: 'not_found', message: 'Resource not found' } }) }, permissions)
    renderApp('/promotions/p1')
    expect(await screen.findByRole('heading', { name: 'Promotion not found' })).toBeInTheDocument()
  })

  it('puts Cancel before the primary Save at the right end', async () => {
    open()
    const save = await screen.findByRole('button', { name: 'Save promotion' })
    const cancel = screen.getByRole('link', { name: 'Cancel' })
    expect(cancel.compareDocumentPosition(save) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})

describe('the banner of a promotion', () => {
  it('invites one when there is none, and shows it as showing when it is on and the promotion is live', async () => {
    asStaff({ 'GET /admin/promotions/p1': json(200, { data: promo() }) }, permissions)
    renderApp('/promotions/p1')
    expect(await screen.findByText(/This promotion has no banner/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove banner' })).not.toBeInTheDocument()
  })

  it('saves a banner with its own on and off switch', async () => {
    let body: unknown
    asStaff(
      {
        'GET /admin/promotions/p1': json(200, { data: promo() }),
        'PUT /admin/promotions/p1/banner': async (request: Request) => {
          body = await request.json()
          return json(200, { data: promo({ banner: banner({ title: 'Big sale', status: 'inactive', position: 3 }) }) })
        },
      },
      permissions,
    )
    renderApp('/promotions/p1')
    await userEvent.type(await screen.findByLabelText('Headline'), 'Big sale')
    await userEvent.type(screen.getByLabelText('Text (optional)'), 'Book early.')
    await userEvent.type(screen.getByLabelText('Button link (optional)'), '/?category=suv')
    await userEvent.clear(screen.getByLabelText('Order'))
    await userEvent.type(screen.getByLabelText('Order'), '3')
    await userEvent.click(screen.getByLabelText('Show this banner on the storefront'))
    await userEvent.click(screen.getByRole('button', { name: 'Save banner' }))
    expect(await screen.findByText('Banner saved.')).toBeInTheDocument()
    expect(body).toEqual({ title: 'Big sale', text: 'Book early.', link: '/?category=suv', link_label: '', position: 3, status: 'inactive' })
    expect(screen.getByText(/The banner is not showing/)).toBeInTheDocument()
  })

  it('says the banner is showing when it is on and the promotion is live', async () => {
    asStaff({ 'GET /admin/promotions/p1': json(200, { data: promo({ banner: banner() }) }) }, permissions)
    renderApp('/promotions/p1')
    expect(await screen.findByText(/The banner is showing on the storefront now/)).toBeInTheDocument()
    expect(screen.getByLabelText('Headline')).toHaveValue('Year-end rates')
  })

  it('removes the banner', async () => {
    const calls = asStaff({ 'GET /admin/promotions/p1': json(200, { data: promo({ banner: banner() }) }), 'DELETE /admin/promotions/p1/banner': json(204, {}) }, permissions)
    renderApp('/promotions/p1')
    await userEvent.click(await screen.findByRole('button', { name: 'Remove banner' }))
    expect(await screen.findByText('Banner removed.')).toBeInTheDocument()
    expect(calls.some((call) => call.method === 'DELETE' && call.path === '/admin/promotions/p1/banner')).toBe(true)
    expect(screen.queryByRole('button', { name: 'Remove banner' })).not.toBeInTheDocument()
  })

  it('needs a headline and shows the API message for an unsafe link', async () => {
    const calls = asStaff({ 'GET /admin/promotions/p1': json(200, { data: promo() }), 'PUT /admin/promotions/p1/banner': json(400, { error: { code: 'invalid_request', message: 'The request data is invalid' } }) }, permissions)
    renderApp('/promotions/p1')
    await screen.findByLabelText('Headline')
    const before = calls.length
    await userEvent.click(screen.getByRole('button', { name: 'Save banner' }))
    expect(await screen.findByText('Enter a headline for the banner.')).toBeInTheDocument()
    expect(calls.length).toBe(before)
    await userEvent.type(screen.getByLabelText('Headline'), 'x')
    await userEvent.type(screen.getByLabelText('Button link (optional)'), 'javascript:alert(1)')
    await userEvent.click(screen.getByRole('button', { name: 'Save banner' }))
    expect((await screen.findAllByRole('alert')).some((alert) => alert.textContent?.includes('The request data is invalid'))).toBe(true)
  })
})

describe('the banner image', () => {
  const withBanner = (extra: Record<string, never> = {}, image: string | null = null) => {
    asStaff({ 'GET /admin/promotions/p1': json(200, { data: promo({ banner: banner({ image_url: image }) }) }), ...extra }, permissions)
    renderApp('/promotions/p1')
  }
  const file = (name: string, type: string, size = 100) => new File([new Uint8Array(size)], name, { type })

  it('waits for the banner to be saved first', async () => {
    asStaff({ 'GET /admin/promotions/p1': json(200, { data: promo() }) }, permissions)
    renderApp('/promotions/p1')
    expect(await screen.findByText('Save the banner first, then add its image.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Choose image')).not.toBeInTheDocument()
  })

  it('sends a JPG as a file upload and shows the image it returns', async () => {
    let received: File | null = null
    withBanner({
      'POST /admin/promotions/p1/banner/image': async (request: Request) => {
        received = (await request.formData()).get('file') as File
        return json(200, { data: promo({ banner: banner({ image_url: 'https://cdn.example.test/banner.jpg' }) }) })
      },
    } as never)
    await userEvent.upload(await screen.findByLabelText('Choose image'), file('banner.jpg', 'image/jpeg'))
    expect(await screen.findByText('Image uploaded.')).toBeInTheDocument()
    expect(received).not.toBeNull()
    expect((received as unknown as Blob).size).toBe(100)
    expect(screen.getByAltText('The current banner image')).toHaveAttribute('src', 'https://cdn.example.test/banner.jpg')
    expect(screen.getByLabelText('Replace image')).toBeInTheDocument()
  })

  it('accepts a PNG and refuses other types and files over 5 MB before sending anything', async () => {
    const calls = asStaff({ 'GET /admin/promotions/p1': json(200, { data: promo({ banner: banner() }) }) }, permissions)
    renderApp('/promotions/p1')
    const input = await screen.findByLabelText('Choose image')
    const before = calls.length
    await userEvent.upload(input, file('a.webp', 'image/webp'), { applyAccept: false })
    expect(await screen.findByText('Choose a JPG or PNG image.')).toBeInTheDocument()
    await userEvent.upload(input, file('big.png', 'image/png', 5 * 1024 * 1024 + 1))
    expect(await screen.findByText('The image must be 5 MB or smaller.')).toBeInTheDocument()
    expect(calls.length).toBe(before)
    expect(input).toHaveAttribute('accept', 'image/jpeg,image/png')
  })

  it('states the standard size, and shows a live preview of the banner with the typed text on it', async () => {
    withBanner({}, 'https://cdn.example.test/banner.jpg')
    expect(await screen.findByText(/Standard size: 1600 × 500 px \(16:5\)/)).toBeInTheDocument()
    const preview = await screen.findByRole('group', { name: 'Preview of the banner on a wide screen' })
    expect(await within(preview).findByText('Year-end rates')).toBeInTheDocument()
    expect(within(preview).getByText('See SUVs')).toBeInTheDocument()
    expect(within(preview).getByAltText('The current banner image')).toHaveAttribute('src', 'https://cdn.example.test/banner.jpg')
    fireEvent.change(screen.getByLabelText('Headline'), { target: { value: 'Typed headline' } })
    expect(await within(preview).findByText('Typed headline')).toBeInTheDocument()
  })

  it('refuses an image that is not 16:5 or not wide enough, naming its size, before sending it', async () => {
    const calls = asStaff({ 'GET /admin/promotions/p1': json(200, { data: promo({ banner: banner() }) }) }, permissions)
    renderApp('/promotions/p1')
    const input = await screen.findByLabelText('Choose image')
    const before = calls.length
    vi.stubGlobal('createImageBitmap', async () => ({ width: 1600, height: 900, close: () => undefined }))
    await userEvent.upload(input, file('wide.png', 'image/png'))
    expect(await screen.findByText(/This one is 1600 × 900 px\./)).toBeInTheDocument()
    vi.stubGlobal('createImageBitmap', async () => ({ width: 1000, height: 312, close: () => undefined }))
    await userEvent.upload(input, file('small.png', 'image/png'))
    expect(await screen.findByText(/This one is 1000 × 312 px\./)).toBeInTheDocument()
    expect(calls.length).toBe(before)
    vi.unstubAllGlobals()
  })

  it('sends an image of the standard size', async () => {
    const calls = asStaff({ 'GET /admin/promotions/p1': json(200, { data: promo({ banner: banner() }) }), 'POST /admin/promotions/p1/banner/image': json(200, { data: promo({ banner: banner({ image_url: 'https://cdn.example.test/x.png' }) }) }) }, permissions)
    renderApp('/promotions/p1')
    vi.stubGlobal('createImageBitmap', async () => ({ width: 1600, height: 500, close: () => undefined }))
    await userEvent.upload(await screen.findByLabelText('Choose image'), file('ok.png', 'image/png'))
    expect(await screen.findByText('Image uploaded.')).toBeInTheDocument()
    expect(calls.some((call) => call.method === 'POST' && call.path.endsWith('/banner/image'))).toBe(true)
    vi.unstubAllGlobals()
  })

  it('shows what the API says when the upload fails', async () => {
    withBanner({ 'POST /admin/promotions/p1/banner/image': json(503, { error: { code: 'storage_unavailable', message: 'File storage is not configured' } }) } as never)
    await userEvent.upload(await screen.findByLabelText('Choose image'), file('a.png', 'image/png'))
    expect(await screen.findByText('File storage is not configured')).toBeInTheDocument()
  })

  it('removes the image', async () => {
    const calls = asStaff({ 'GET /admin/promotions/p1': json(200, { data: promo({ banner: banner({ image_url: 'https://cdn.example.test/banner.jpg' }) }) }), 'DELETE /admin/promotions/p1/banner/image': json(204, {}) }, permissions)
    renderApp('/promotions/p1')
    await userEvent.click(await screen.findByRole('button', { name: 'Remove image' }))
    expect(await screen.findByText('Image removed.')).toBeInTheDocument()
    expect(calls.some((call) => call.method === 'DELETE' && call.path === '/admin/promotions/p1/banner/image')).toBe(true)
    expect(screen.queryByAltText('The current banner image')).not.toBeInTheDocument()
  })
})

describe('vouchers and flash sales', () => {
  it('keeps vouchers and promotions apart: two links, two lists, each asking for its own kind', async () => {
    const seen: string[] = []
    asStaff({ 'GET /admin/promotions': (request) => (seen.push(new URL(request.url).search), list([promo({ code: 'WELCOME10', name: 'Welcome' })])) }, ['promotion.manage', 'voucher.manage'])
    renderApp('/vouchers')
    expect(await screen.findByText('WELCOME10')).toBeInTheDocument()
    expect(seen[seen.length - 1]).toContain('kind=voucher')
    expect(screen.getByRole('link', { name: 'Promotions' })).toHaveAttribute('href', '/promotions')
    expect(screen.getByRole('link', { name: 'Vouchers' })).toHaveAttribute('href', '/vouchers')
    expect(screen.getByRole('link', { name: 'New voucher' })).toHaveAttribute('href', '/vouchers/new')
    expect(screen.getByRole('link', { name: 'Welcome' })).toHaveAttribute('href', '/vouchers/p1')
  })

  it('shows each link only to the role that holds its permission', async () => {
    asStaff({ 'GET /admin/promotions': list([]) }, ['voucher.manage'])
    renderApp('/vouchers')
    await screen.findByText('There are no vouchers yet.')
    expect(screen.queryByRole('link', { name: 'Promotions' })).not.toBeInTheDocument()
    cleanup()
    asStaff({}, ['voucher.manage'])
    renderApp('/promotions')
    expect(await screen.findByRole('heading', { name: 'No access' })).toBeInTheDocument()
  })

  it('has no code field on a promotion and sends none', async () => {
    let body: Record<string, unknown> | undefined
    asStaff(
      {
        'POST /admin/promotions': async (request: Request) => {
          body = await request.json()
          return json(201, { data: promo({ id: 'p8', name: 'Weekend' }) })
        },
        'GET /admin/promotions/p8': json(200, { data: promo({ id: 'p8', name: 'Weekend' }) }),
      },
      permissions,
    )
    renderApp('/promotions/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Weekend')
    expect(screen.queryByLabelText(/Voucher code/)).not.toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Discount (%)'), '10')
    await userEvent.click(screen.getByRole('button', { name: 'Create promotion' }))
    expect(await screen.findByText('Promotion created. You can add a banner for it below.')).toBeInTheDocument()
    expect(body).not.toHaveProperty('code')
    expect(body).toMatchObject({ flash_sale: false })
  })

  it('asks for the code on a voucher', async () => {
    const calls = asStaff({}, ['voucher.manage'])
    renderApp('/vouchers/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'No code')
    await userEvent.type(screen.getByLabelText('Discount (%)'), '10')
    await userEvent.click(screen.getByRole('button', { name: 'Create voucher' }))
    expect(await screen.findByText(/Enter\ the\ voucher\ code\./)).toBeInTheDocument()
    expect(calls.some((call) => call.method === 'POST' && call.path.startsWith('/admin') && call.path !== '/admin/activity')).toBe(false)
  })

  it('makes the end time and the quota required once the promotion is a flash sale', async () => {
    let body: Record<string, unknown> | undefined
    asStaff(
      {
        'POST /admin/promotions': async (request: Request) => {
          body = await request.json()
          return json(201, { data: promo({ id: 'p7', name: 'Flash', flash_sale: true }) })
        },
        'GET /admin/promotions/p7': json(200, { data: promo({ id: 'p7', name: 'Flash', flash_sale: true }) }),
      },
      permissions,
    )
    renderApp('/promotions/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Flash')
    await userEvent.type(screen.getByLabelText('Discount (%)'), '15')
    expect(screen.getByLabelText('Ends (optional)')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('switch', { name: 'Flash sale' }))
    expect(screen.getByLabelText('Ends')).toBeInTheDocument()
    expect(screen.getByLabelText('Quota (bookings)')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Create promotion' }))
    expect(await screen.findByText(/A\ flash\ sale\ needs\ an\ end\ time\./)).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Ends'), '2099-12-02T12:00')
    await userEvent.click(screen.getByRole('button', { name: 'Create promotion' }))
    expect(await screen.findByText(/A\ flash\ sale\ needs\ a\ quota\./)).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Quota (bookings)'), '30')
    await userEvent.click(screen.getByRole('button', { name: 'Create promotion' }))
    expect(await screen.findByText('Promotion created. You can add a banner for it below.')).toBeInTheDocument()
    expect(body).toMatchObject({ flash_sale: true, max_redemptions: 30 })
    expect(typeof body?.ends_at).toBe('string')
  })

  it('shows a flash sale as such in the list', async () => {
    asStaff({ 'GET /admin/promotions': list([promo({ name: 'Midnight', flash_sale: true, ends_at: '2099-12-02T12:00:00Z', max_redemptions: 30 })]) }, permissions)
    renderApp('/promotions')
    expect(await screen.findByText('Flash sale')).toBeInTheDocument()
  })
})

describe('choosing which cars a promotion applies to', () => {
  const agya = { id: '11111111-1111-4111-8111-111111111111', name: 'Toyota Agya 2021', plate_number: 'B 1 AGY' }
  const camry = { id: '22222222-2222-4222-8222-222222222222', name: 'Toyota Camry 2022', plate_number: 'B 2 CMY' }
  const hiace = { id: '33333333-3333-4333-8333-333333333333', name: 'Toyota Hiace 2020', plate_number: 'B 3 HCE' }

  const create = (extra: Record<string, unknown> = {}) => {
    const sent: { body?: Record<string, unknown>; searches: string[] } = { searches: [] }
    asStaff(
      {
        'GET /admin/promotions/cars': (request: Request) => {
          const q = new URL(request.url).searchParams.get('q') ?? ''
          sent.searches.push(q)
          return json(200, { data: [agya, camry, hiace].filter((car) => `${car.name} ${car.plate_number}`.toLowerCase().includes(q.toLowerCase())) })
        },
        'POST /admin/promotions': async (request: Request) => {
          sent.body = await request.json()
          return json(201, { data: promo({ id: 'p6', name: 'Chosen' }) })
        },
        'GET /admin/promotions/p6': json(200, { data: promo({ id: 'p6', name: 'Chosen' }) }),
        ...extra,
      } as never,
      permissions,
    )
    return sent
  }

  it('applies to every car unless told otherwise, and sends nothing extra', async () => {
    const sent = create()
    renderApp('/promotions/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Everything')
    await userEvent.type(screen.getByLabelText('Discount (%)'), '10')
    expect(screen.getByLabelText('Applies to')).toHaveValue('all')
    await userEvent.click(screen.getByRole('button', { name: 'Create promotion' }))
    await screen.findByText('Promotion created. You can add a banner for it below.')
    expect(sent.body).toMatchObject({ scope: 'all' })
    expect(sent.body).not.toHaveProperty('categories')
    expect(sent.body).not.toHaveProperty('car_ids')
  })

  it('chooses several types of car at once', async () => {
    const sent = create()
    renderApp('/promotions/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'City and SUV')
    await userEvent.type(screen.getByLabelText('Discount (%)'), '10')
    await userEvent.selectOptions(screen.getByLabelText('Applies to'), 'selected')
    await userEvent.click(screen.getByRole('button', { name: 'Create promotion' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose at least one type or one car.')
    await userEvent.click(screen.getByRole('checkbox', { name: 'City car' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'SUV' }))
    await userEvent.click(screen.getByRole('button', { name: 'Create promotion' }))
    await screen.findByText('Promotion created. You can add a banner for it below.')
    expect(sent.body).toMatchObject({ scope: 'selected', categories: ['city', 'suv'] })
    expect(sent.body).not.toHaveProperty('car_ids')
  })

  it('chooses specific cars from a searchable list and shows them as chips', async () => {
    const sent = create()
    renderApp('/promotions/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Four units')
    await userEvent.type(screen.getByLabelText('Discount (%)'), '10')
    await userEvent.selectOptions(screen.getByLabelText('Applies to'), 'selected')
    await userEvent.click(screen.getByRole('button', { name: 'Create promotion' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose at least one type or one car.')
    const list = await screen.findByRole('group', { name: 'Cars to choose from' })
    await userEvent.click(await within(list).findByRole('checkbox', { name: /Toyota Agya 2021/ }))
    await userEvent.click(within(list).getByRole('checkbox', { name: /Toyota Hiace 2020/ }))
    const chips = screen.getByRole('group', { name: 'Chosen cars' })
    expect(within(chips).getAllByRole('button', { name: /^Remove the car/ })).toHaveLength(2)

    await userEvent.type(screen.getByLabelText('Add specific cars'), 'camry')
    await waitFor(() => expect(sent.searches).toContain('camry'))
    await userEvent.click(await within(screen.getByRole('group', { name: 'Cars to choose from' })).findByRole('checkbox', { name: /Toyota Camry 2022/ }))
    expect(within(screen.getByRole('group', { name: 'Chosen cars' })).getAllByRole('button', { name: /^Remove the car/ })).toHaveLength(3)

    await userEvent.click(within(screen.getByRole('group', { name: 'Chosen cars' })).getByRole('button', { name: 'Remove the car Toyota Hiace 2020' }))
    await userEvent.click(screen.getByRole('button', { name: 'Create promotion' }))
    await screen.findByText('Promotion created. You can add a banner for it below.')
    expect(sent.body).toMatchObject({ scope: 'selected', car_ids: [agya.id, camry.id] })
    expect(sent.body).not.toHaveProperty('categories')
  })

  it('says in the list which types or cars a promotion is for', async () => {
    asStaff(
      {
        'GET /admin/promotions': list([
          promo({ id: 'a', name: 'Types', scope: 'selected', categories: ['city', 'suv'] }),
          promo({ id: 'b', name: 'Cars', scope: 'selected', cars: [agya, camry, hiace] }),
          promo({ id: 'c', name: 'Gone', scope: 'selected', cars: [] }),
          promo({ id: 'd', name: 'Both', scope: 'selected', categories: ['suv', 'luxury'], cars: [{ id: 'x', name: 'Honda Brio 2023', plate_number: 'B 9 BRO' }] }),
        ]),
      },
      permissions,
    )
    renderApp('/promotions')
    expect(await screen.findByText('City car, SUV')).toBeInTheDocument()
    expect(screen.getByText('Toyota Agya, Toyota Camry +1')).toBeInTheDocument()
    expect(screen.getByText('No cars left')).toBeInTheDocument()
    expect(screen.getByText('SUV, Luxury, Honda Brio')).toBeInTheDocument()
  })

  it('picks types and specific cars together: SUV, Luxury and one Honda Brio', async () => {
    const sent = create()
    renderApp('/promotions/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Mixed')
    await userEvent.type(screen.getByLabelText('Discount (%)'), '10')
    await userEvent.selectOptions(screen.getByLabelText('Applies to'), 'selected')
    await userEvent.click(screen.getByRole('checkbox', { name: 'SUV' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Luxury' }))
    await userEvent.click(await within(await screen.findByRole('group', { name: 'Cars to choose from' })).findByRole('checkbox', { name: /Toyota Camry 2022/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Create promotion' }))
    await screen.findByText('Promotion created. You can add a banner for it below.')
    expect(sent.body).toMatchObject({ scope: 'selected', categories: ['suv', 'luxury'], car_ids: [camry.id] })
  })
})

describe('whether a promotion or voucher combines', () => {
  it('is off by default, can be switched on, and is sent', async () => {
    let body: Record<string, unknown> | undefined
    asStaff(
      {
        'POST /admin/promotions': async (request: Request) => {
          body = await request.json()
          return json(201, { data: promo({ id: 'p5', name: 'Friendly', combinable: true }) })
        },
        'GET /admin/promotions/p5': json(200, { data: promo({ id: 'p5', name: 'Friendly', combinable: true }) }),
      },
      permissions,
    )
    renderApp('/promotions/new')
    await userEvent.type(await screen.findByLabelText('Name'), 'Friendly')
    await userEvent.type(screen.getByLabelText('Discount (%)'), '10')
    const toggle = screen.getByRole('switch', { name: 'Use together with a voucher' })
    expect(toggle).toHaveAttribute('aria-checked', 'false')
    await userEvent.click(toggle)
    expect(screen.getByText('Can be used together with a voucher')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Create promotion' }))
    await screen.findByText('Promotion created. You can add a banner for it below.')
    expect(body).toMatchObject({ combinable: true })
  })

  it('says on a voucher that it combines with a promotion, and the list notes it', async () => {
    asStaff({ 'GET /admin/promotions': list([promo({ id: 'v1', name: 'Welcome', code: 'WELCOME10', combinable: true })]) }, ['voucher.manage'])
    renderApp('/vouchers')
    expect(await screen.findByText(/All cars, with a promotion/)).toBeInTheDocument()
    cleanup()
    asStaff({ 'GET /admin/promotions/v1': json(200, { data: promo({ id: 'v1', name: 'Welcome', code: 'WELCOME10', combinable: true }) }) }, ['voucher.manage'])
    renderApp('/vouchers/v1')
    expect(await screen.findByRole('switch', { name: 'Use together with a promotion' })).toHaveAttribute('aria-checked', 'true')
  })
})
