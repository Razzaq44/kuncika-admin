import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { asStaff, json, renderApp } from './test/helpers'

const driver = (overrides: Record<string, unknown> = {}) => ({
  id: 'd1',
  full_name: 'Andi Wijaya',
  phone: '0811 2222',
  license_number: 'SIM-001',
  status: 'active',
  ktp_number: '3174010101900001',
  email: null,
  phone2: null,
  address: null,
  birth_date: null,
  license_class: 'B1',
  license_expires_on: '2030-01-01',
  emergency_name: null,
  emergency_phone: null,
  notes: null,
  has_license_photo: true,
  has_ktp_photo: true,
  complete: true,
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
  ...overrides,
})

const page = (drivers: unknown[]) => json(200, { data: drivers, meta: { page: 1, per_page: 20, total: drivers.length } })

const manager = ['driver.read', 'driver.write', 'driver_block.write']

describe('the drivers list', () => {
  it('shows each driver with the phone and status, and a link to edit them', async () => {
    asStaff({ 'GET /admin/drivers': page([driver(), driver({ id: 'd2', full_name: 'Budi', license_number: 'SIM-002', status: 'inactive' })]) }, manager)
    renderApp('/drivers')
    const link = await screen.findByRole('link', { name: 'Andi Wijaya' })
    expect(link).toHaveAttribute('href', '/drivers/d1')
    expect(screen.getByText('SIM-001')).toBeInTheDocument()
    expect(screen.getAllByText('0811 2222')).toHaveLength(2)
    expect(screen.getByRole('switch', { name: 'Budi on or off' })).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByRole('switch', { name: 'Andi Wijaya on or off' })).toHaveAttribute('aria-checked', 'true')
  })

  it('has a Drivers link in the sidebar for a role that may see them', async () => {
    asStaff({ 'GET /admin/drivers': page([]) }, ['driver.read'])
    renderApp('/')
    expect(await screen.findByRole('link', { name: 'Drivers' })).toHaveAttribute('href', '/drivers')
  })

  it('switches a driver off from the table', async () => {
    let body: unknown
    asStaff(
      {
        'GET /admin/drivers': page([driver()]),
        'PATCH /admin/drivers/d1': async (request: Request) => {
          body = await request.json()
          return json(200, { data: driver({ status: 'inactive' }) })
        },
      },
      manager,
    )
    renderApp('/drivers')
    await userEvent.click(await screen.findByRole('switch', { name: 'Andi Wijaya on or off' }))
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Andi Wijaya on or off' })).toHaveAttribute('aria-checked', 'false'))
    expect(body).toEqual({ status: 'inactive' })
  })

  it('shows the reason when a driver cannot be switched', async () => {
    asStaff({ 'GET /admin/drivers': page([driver()]), 'PATCH /admin/drivers/d1': json(500, { error: { code: 'internal', message: 'Something went wrong on our side' } }) }, manager)
    renderApp('/drivers')
    await userEvent.click(await screen.findByRole('switch', { name: 'Andi Wijaya on or off' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong on our side')
  })

  it('offers View, no New driver and no Switch for a role that may only look', async () => {
    asStaff({ 'GET /admin/drivers': page([driver()]) }, ['driver.read'])
    renderApp('/drivers')
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for Andi Wijaya' }))
    expect(screen.getByRole('menuitem', { name: 'View' })).toBeInTheDocument()
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'New driver' })).not.toBeInTheDocument()
  })

  it('says so when no driver matches the filters', async () => {
    asStaff({ 'GET /admin/drivers': page([]) }, manager)
    renderApp('/drivers?q=zzz')
    expect(await screen.findByText('No driver matches these filters.')).toBeInTheDocument()
  })
})

const image = () => new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'Content-Type': 'image/jpeg' } })

const documents = { 'GET /admin/drivers/d1/documents/license': image, 'GET /admin/drivers/d1/documents/ktp': image }

async function fillNewDriver(extra: { license?: boolean; ktp?: boolean } = { license: true, ktp: true }) {
  await userEvent.type(await screen.findByLabelText('Full name'), ' Andi Wijaya ')
  await userEvent.type(screen.getByLabelText('KTP number'), '3174010101900001')
  await userEvent.type(screen.getByLabelText('WhatsApp number'), '0811 2222')
  await userEvent.type(screen.getByLabelText('License number'), 'sim-001')
  await userEvent.selectOptions(screen.getByLabelText('License class'), 'B1')
  await userEvent.type(screen.getByLabelText('Expires on'), '2030-01-01')
  const photo = new File(['x'], 'sim.jpg', { type: 'image/jpeg' })
  if (extra.license) await userEvent.upload(screen.getByLabelText(/Photo of the driving license/), photo)
  if (extra.ktp) await userEvent.upload(screen.getByLabelText(/Photo of the KTP/), new File(['x'], 'ktp.jpg', { type: 'image/jpeg' }))
}

describe('adding and editing a driver', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:preview')
    URL.revokeObjectURL = vi.fn()
  })

  it('puts the cursor in the first empty field and sends nothing', async () => {
    const calls = asStaff({}, manager)
    renderApp('/drivers/new')
    await userEvent.click(await screen.findByRole('button', { name: 'Add driver' }))
    expect(await screen.findByText("Enter the driver's name.")).toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText('Full name')).toHaveFocus())
    expect(calls.some((call) => call.method === 'POST' && call.path.startsWith('/admin') && call.path !== '/admin/activity')).toBe(false)
  })

  it('asks for the KTP number, with 16 digits', async () => {
    asStaff({}, manager)
    renderApp('/drivers/new')
    await userEvent.type(await screen.findByLabelText('Full name'), 'Budi')
    await userEvent.type(screen.getByLabelText('WhatsApp number'), '0812')
    await userEvent.click(screen.getByRole('button', { name: 'Add driver' }))
    expect(await screen.findByText('Enter the KTP number.')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('KTP number'), '12345')
    await userEvent.click(screen.getByRole('button', { name: 'Add driver' }))
    expect(await screen.findByText('The KTP number has 16 digits.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText('KTP number')).toHaveFocus())
  })

  it('will not add a driver without the photo of the license and of the KTP', async () => {
    const calls = asStaff({}, manager)
    renderApp('/drivers/new')
    await fillNewDriver({})
    await userEvent.click(screen.getByRole('button', { name: 'Add driver' }))
    expect(await screen.findByText('Choose the photo of the driving license.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText(/Photo of the driving license/)).toHaveFocus())
    await userEvent.upload(screen.getByLabelText(/Photo of the driving license/), new File(['x'], 'sim.jpg', { type: 'image/jpeg' }))
    await userEvent.click(screen.getByRole('button', { name: 'Add driver' }))
    expect(await screen.findByText('Choose the photo of the KTP.')).toBeInTheDocument()
    expect(calls.some((call) => call.method === 'POST' && call.path === '/admin/drivers')).toBe(false)
  })

  it('refuses a file that is not an image', async () => {
    asStaff({}, manager)
    renderApp('/drivers/new')
    await userEvent.upload(await screen.findByLabelText(/Photo of the driving license/), new File(['x'], 'sim.pdf', { type: 'application/pdf' }), { applyAccept: false })
    expect(await screen.findByText(/sim\.pdf: choose a JPG, PNG or WebP image/)).toBeInTheDocument()
  })

  it('adds a driver, uploads both photos, and opens their page with a note', async () => {
    let body: unknown
    const uploads: string[] = []
    asStaff(
      {
        'POST /admin/drivers': async (request: Request) => {
          body = await request.json()
          return json(201, { data: driver() })
        },
        'PUT /admin/drivers/d1/documents/license': () => (uploads.push('license'), json(200, { data: driver() })),
        'PUT /admin/drivers/d1/documents/ktp': () => (uploads.push('ktp'), json(200, { data: driver() })),
        'GET /admin/drivers/d1': json(200, { data: driver() }),
        'GET /admin/drivers/d1/blocks': json(200, { data: [] }),
        ...documents,
      },
      manager,
    )
    renderApp('/drivers/new')
    await fillNewDriver()
    await userEvent.type(screen.getByLabelText('Email (optional)'), 'andi@example.com')
    await userEvent.click(screen.getByRole('button', { name: 'Add driver' }))
    expect(await screen.findByText(/Driver added/)).toBeInTheDocument()
    expect(body).toMatchObject({ full_name: 'Andi Wijaya', phone: '0811 2222', license_number: 'sim-001', ktp_number: '3174010101900001', license_class: 'B1', license_expires_on: '2030-01-01', email: 'andi@example.com' })
    expect(uploads).toEqual(['license', 'ktp'])
    expect(await screen.findByRole('heading', { name: 'Andi Wijaya' })).toBeInTheDocument()
  })

  it('says which photo did not upload, and keeps the driver', async () => {
    asStaff(
      {
        'POST /admin/drivers': json(201, { data: driver({ has_license_photo: false, has_ktp_photo: false, complete: false }) }),
        'PUT /admin/drivers/d1/documents/license': json(503, { error: { code: 'storage_unavailable', message: 'File storage is not configured' } }),
        'PUT /admin/drivers/d1/documents/ktp': json(200, { data: driver({ has_license_photo: false }) }),
        'GET /admin/drivers/d1': json(200, { data: driver({ has_license_photo: false, complete: false }) }),
        'GET /admin/drivers/d1/blocks': json(200, { data: [] }),
        ...documents,
      },
      manager,
    )
    renderApp('/drivers/new')
    await fillNewDriver()
    await userEvent.click(screen.getByRole('button', { name: 'Add driver' }))
    expect(await screen.findByText(/The license photo did not upload: File storage is not configured/)).toBeInTheDocument()
    expect(screen.getAllByText(/not assigned to bookings until/).length).toBeGreaterThan(0)
  })

  it('shows a taken license or KTP number under its field', async () => {
    asStaff({ 'POST /admin/drivers': json(409, { error: { code: 'ktp_taken', message: 'The KTP number is already registered' } }) }, manager)
    renderApp('/drivers/new')
    await fillNewDriver()
    await userEvent.click(screen.getByRole('button', { name: 'Add driver' }))
    expect(await screen.findByText('Another driver already has this KTP number.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText('KTP number')).toHaveFocus())
  })

  it('saves a change and clears an optional field with an empty value', async () => {
    let body: unknown
    asStaff(
      {
        'GET /admin/drivers/d1': json(200, { data: driver({ phone2: '0899' }) }),
        'GET /admin/drivers/d1/blocks': json(200, { data: [] }),
        'PATCH /admin/drivers/d1': async (request: Request) => {
          body = await request.json()
          return json(200, { data: driver({ phone: '0899 1111' }) })
        },
        ...documents,
      },
      manager,
    )
    renderApp('/drivers/d1')
    const phone = await screen.findByLabelText('WhatsApp number')
    await userEvent.clear(phone)
    await userEvent.type(phone, '0899 1111')
    await userEvent.clear(screen.getByLabelText('Second WhatsApp number (optional)'))
    await userEvent.click(screen.getByRole('button', { name: 'Save driver' }))
    expect(await screen.findByText('Driver saved.')).toBeInTheDocument()
    expect(body).toMatchObject({ phone: '0899 1111', phone2: '', ktp_number: '3174010101900001', license_class: 'B1' })
  })

  it('shows the stored photos and replaces one', async () => {
    let uploaded = false
    asStaff(
      {
        'GET /admin/drivers/d1': json(200, { data: driver() }),
        'GET /admin/drivers/d1/blocks': json(200, { data: [] }),
        'PUT /admin/drivers/d1/documents/ktp': () => ((uploaded = true), json(200, { data: driver() })),
        ...documents,
      },
      manager,
    )
    renderApp('/drivers/d1')
    expect(await screen.findByAltText('Photo of the driving license')).toBeInTheDocument()
    expect(screen.getByAltText('Photo of the KTP')).toBeInTheDocument()
    await userEvent.upload(screen.getByLabelText(/Photo of the KTP/), new File(['x'], 'ktp.png', { type: 'image/png' }))
    expect(await screen.findByText('The KTP photo is saved.')).toBeInTheDocument()
    expect(uploaded).toBe(true)
  })

  it('warns that an incomplete driver is not assigned', async () => {
    asStaff({ 'GET /admin/drivers/d1': json(200, { data: driver({ ktp_number: null, has_ktp_photo: false, complete: false }) }), 'GET /admin/drivers/d1/blocks': json(200, { data: [] }), ...documents }, manager)
    renderApp('/drivers/d1')
    expect(await screen.findByText(/not assigned to bookings until the KTP number/)).toBeInTheDocument()
  })

  it('deletes a driver from their page after a question', async () => {
    let deleted = false
    asStaff(
      {
        'GET /admin/drivers/d1': json(200, { data: driver() }),
        'GET /admin/drivers/d1/blocks': json(200, { data: [] }),
        'GET /admin/drivers': page([]),
        'DELETE /admin/drivers/d1': () => ((deleted = true), json(204, null)),
        ...documents,
      },
      manager,
    )
    renderApp('/drivers/d1')
    await userEvent.click(await screen.findByRole('button', { name: 'Delete driver' }))
    expect(screen.getByRole('heading', { name: 'Delete 1 driver?' })).toBeInTheDocument()
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete 1 driver' }))
    expect(await screen.findByText('Andi Wijaya deleted.')).toBeInTheDocument()
    expect(deleted).toBe(true)
  })

  it('says why a driver could not be deleted', async () => {
    asStaff(
      {
        'GET /admin/drivers/d1': json(200, { data: driver() }),
        'GET /admin/drivers/d1/blocks': json(200, { data: [] }),
        'DELETE /admin/drivers/d1': json(409, { error: { code: 'driver_used', message: 'Bookings used this driver, so they cannot be deleted. Switch them off instead' } }),
        ...documents,
      },
      manager,
    )
    renderApp('/drivers/d1')
    await userEvent.click(await screen.findByRole('button', { name: 'Delete driver' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete 1 driver' }))
    expect(await screen.findByText(/Bookings used this driver/)).toBeInTheDocument()
  })

  it('says when the driver does not exist', async () => {
    asStaff({ 'GET /admin/drivers/zzz': json(404, { error: { code: 'not_found', message: 'Resource not found' } }) }, manager)
    renderApp('/drivers/zzz')
    expect(await screen.findByRole('heading', { name: 'Driver not found' })).toBeInTheDocument()
  })
})

describe('deleting drivers from the list', () => {
  it('deletes the ones picked, and reports the one that was kept', async () => {
    let body: { ids: string[] } | undefined
    asStaff(
      {
        'GET /admin/drivers': page([driver(), driver({ id: 'd2', full_name: 'Budi', license_number: 'SIM-002' })]),
        'POST /admin/drivers/delete': async (request: Request) => {
          body = await request.json()
          return json(200, { data: { deleted: ['d1'], skipped: ['d2'] } })
        },
      },
      manager,
    )
    renderApp('/drivers')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Select Andi Wijaya' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Budi' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete 2' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete 2 drivers' }))
    expect(await screen.findByText(/1 driver deleted\. Kept because bookings used them: Budi/)).toBeInTheDocument()
    expect(body).toEqual({ ids: ['d1', 'd2'] })
  })

  it('deletes one driver from the menu of their row', async () => {
    let body: { ids: string[] } | undefined
    asStaff(
      {
        'GET /admin/drivers': page([driver()]),
        'POST /admin/drivers/delete': async (request: Request) => {
          body = await request.json()
          return json(200, { data: { deleted: ['d1'], skipped: [] } })
        },
      },
      manager,
    )
    renderApp('/drivers')
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for Andi Wijaya' }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Delete' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete 1 driver' }))
    expect(await screen.findByText('1 driver deleted.')).toBeInTheDocument()
    expect(body).toEqual({ ids: ['d1'] })
  })

  it('marks a driver whose details or photos are missing', async () => {
    asStaff({ 'GET /admin/drivers': page([driver({ complete: false, has_ktp_photo: false })]) }, manager)
    renderApp('/drivers')
    expect(await screen.findByText('Not assigned: details or photos missing')).toBeInTheDocument()
  })

  it('has no checkboxes and no Delete for a role that may only look', async () => {
    asStaff({ 'GET /admin/drivers': page([driver()]) }, ['driver.read'])
    renderApp('/drivers')
    await screen.findByRole('link', { name: 'Andi Wijaya' })
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Andi Wijaya' }))
    expect(screen.queryByRole('menuitem', { name: 'Delete' })).not.toBeInTheDocument()
  })
})

describe('the leave days of a driver', () => {
  it('lists them and removes one after a question', async () => {
    let blocks = [{ id: 'b1', start_date: '2026-12-10', end_date: '2026-12-12', reason: 'Family', created_at: '2026-11-01T00:00:00Z' }]
    asStaff(
      {
        'GET /admin/drivers/d1': json(200, { data: driver() }),
        'GET /admin/drivers/d1/blocks': () => json(200, { data: blocks }),
        'DELETE /admin/drivers/d1/blocks/b1': () => {
          blocks = []
          return json(204, null)
        },
      },
      manager,
    )
    renderApp('/drivers/d1')
    expect(await screen.findByText('10 Dec 2026 to 12 Dec 2026')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Remove the block from 10 Dec 2026/ }))
    expect(screen.getByRole('heading', { name: 'Remove this leave block?' })).toBeInTheDocument()
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove block' }))
    expect(await screen.findByText('No leave is planned.')).toBeInTheDocument()
  })
})
