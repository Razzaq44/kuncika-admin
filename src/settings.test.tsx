import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { asStaff, json, renderApp } from './test/helpers'

const setting = (overrides: Record<string, unknown>) => ({ key: 'booking.max_rental_days', type: 'integer', value: 14, default: 14, min: 1, max: 60, description: 'The longest rental a customer can book.', ...overrides })

const catalog = () => [
  setting({}),
  setting({ key: 'refund.full_percent', value: 100, default: 100, min: 0, max: 100, description: 'Refund with three or more days to go.' }),
  setting({ key: 'storefront.banner_title', type: 'text', value: '', default: '', min: undefined, max: undefined, max_length: 80, description: 'Headline of the promotion banner. Empty hides it.' }),
]

const open = (routes: Record<string, never> = {}) => {
  const calls = asStaff({ 'GET /settings': json(200, { data: catalog() }), ...routes }, ['settings.manage'])
  renderApp('/settings')
  return calls
}

describe('the sidebar', () => {
  it('holds the account area at the bottom: who is signed in, and a neutral Sign out button', async () => {
    asStaff({}, ['settings.manage'])
    renderApp('/')
    const side = await screen.findByRole('complementary')
    expect(within(side).getByText('Sari Admin')).toBeInTheDocument()
    expect(within(side).getByText('Admin')).toBeInTheDocument()
    const signOut = within(side).getByRole('button', { name: 'Sign out' })
    expect(signOut).not.toHaveClass('btn-danger')
    expect(within(screen.getByRole('navigation', { name: 'Back office' })).queryByRole('button')).not.toBeInTheDocument()
  })

  it('shows Settings only to a role that may manage them', async () => {
    asStaff({}, ['settings.manage'])
    renderApp('/')
    const manage = await screen.findByRole('navigation', { name: 'Manage' })
    expect(within(manage).getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings')
  })

  it('has no Settings link for an admin', async () => {
    asStaff({}, ['booking.read'])
    renderApp('/')
    await screen.findByRole('complementary')
    expect(screen.queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument()
  })

  it('keeps the settings closed to a role without the permission', async () => {
    asStaff({}, ['booking.read'])
    renderApp('/settings')
    expect(await screen.findByRole('heading', { name: 'No access' })).toBeInTheDocument()
  })

  it('opens and closes the menu on a phone', async () => {
    asStaff({}, ['booking.read'])
    renderApp('/')
    const menu = await screen.findByRole('button', { name: 'Menu' })
    expect(menu).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(menu)
    expect(menu).toHaveAttribute('aria-expanded', 'true')
    await userEvent.keyboard('{Escape}')
    expect(menu).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes the menu after choosing a page', async () => {
    asStaff({ 'GET /admin/bookings': json(200, { data: [], meta: { page: 1, per_page: 20, total: 0 } }) }, ['booking.read'])
    renderApp('/')
    const menu = await screen.findByRole('button', { name: 'Menu' })
    await userEvent.click(menu)
    await userEvent.click(screen.getByRole('link', { name: 'Bookings' }))
    expect(await screen.findByRole('heading', { name: 'Bookings' })).toBeInTheDocument()
    expect(menu).toHaveAttribute('aria-expanded', 'false')
  })
})

describe('the top bar and the theme', () => {
  it('puts the Menu button first, on the side the drawer opens from', async () => {
    asStaff({}, ['booking.read'])
    renderApp('/')
    const menu = await screen.findByRole('button', { name: 'Menu' })
    expect(menu.parentElement?.firstElementChild).toBe(menu)
  })

  it('puts the theme switch in the top bar on a phone, outside the drawer', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }))
    asStaff({}, ['booking.read'])
    renderApp('/')
    const toggle = await screen.findByRole('button', { name: 'Switch to the dark theme' })
    expect(screen.getByRole('banner')).toContainElement(toggle)
    expect(screen.getAllByRole('button', { name: /Switch to the/ })).toHaveLength(1)
  })

  it('follows the sidebar breakpoint, not the filters one: at 800px the sidebar is a drawer, so the switch is in the top bar', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('768'), addEventListener: () => undefined, removeEventListener: () => undefined }))
    asStaff({}, ['booking.read'])
    renderApp('/')
    const toggle = await screen.findByRole('button', { name: 'Switch to the dark theme' })
    expect(screen.getByRole('banner')).toContainElement(toggle)
    expect(screen.getByRole('complementary')).not.toContainElement(toggle)
  })

  it('switches between the light and the dark theme and remembers the choice', async () => {
    asStaff({}, ['booking.read'])
    renderApp('/')
    await userEvent.click(await screen.findByRole('button', { name: 'Switch to the dark theme' }))
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    expect(localStorage.getItem('rentcar.admin.theme')).toBe('dark')
    await userEvent.click(screen.getByRole('button', { name: 'Switch to the light theme' }))
    expect(document.documentElement).toHaveAttribute('data-theme', 'light')
    expect(localStorage.getItem('rentcar.admin.theme')).toBe('light')
  })

  it('starts from the stored theme', async () => {
    localStorage.setItem('rentcar.admin.theme', 'dark')
    asStaff({}, ['booking.read'])
    renderApp('/')
    expect(await screen.findByRole('button', { name: 'Switch to the light theme' })).toBeInTheDocument()
  })

  it('offers the switch on the sign-in page too', () => {
    renderApp('/login')
    expect(screen.getByRole('button', { name: 'Switch to the dark theme' })).toBeInTheDocument()
  })
})

describe('the settings page', () => {
  it('groups the settings and shows each default, range and description', async () => {
    open()
    expect(await screen.findByRole('heading', { name: 'Bookings' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Refunds' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Storefront banner' })).toBeInTheDocument()
    expect(screen.getByLabelText('Longest rental (days)')).toHaveValue('14')
    expect(screen.getByText(/The longest rental a customer can book\. Between 1 and 60\./)).toBeInTheDocument()
    expect(screen.getByText(/Up to 80 characters\./)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled()
  })

  it('sends only what changed and names the number in the button', async () => {
    let body: unknown
    open({
      'PUT /settings': async (request: Request) => {
        body = await request.json()
        return json(200, { data: catalog().map((item) => (item.key === 'booking.max_rental_days' ? { ...item, value: 21 } : item)) })
      },
    } as never)
    const field = await screen.findByLabelText('Longest rental (days)')
    await userEvent.clear(field)
    await userEvent.type(field, '21')
    await userEvent.click(screen.getByRole('button', { name: 'Save 1 change' }))
    expect(await screen.findByText('Setting saved. It applies from the next request.')).toBeInTheDocument()
    expect(body).toEqual({ values: { 'booking.max_rental_days': 21 } })
    expect(screen.getByLabelText('Longest rental (days)')).toHaveValue('21')
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled()
  })

  it('refuses a number outside the range before calling the API', async () => {
    const calls = open()
    const field = await screen.findByLabelText('Longest rental (days)')
    await userEvent.clear(field)
    await userEvent.type(field, '90')
    const before = calls.length
    await userEvent.click(screen.getByRole('button', { name: 'Save 1 change' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Longest rental (days) must be between 1 and 60.')
    expect(calls.length).toBe(before)
    expect(field).toHaveValue('90')
  })

  it('shows the API message and keeps what was typed when the API refuses', async () => {
    open({ 'PUT /settings': json(400, { error: { code: 'invalid_request', message: 'Partial refund cannot be above the full refund.' } }) } as never)
    const field = await screen.findByLabelText('Full refund (%)')
    await userEvent.clear(field)
    await userEvent.type(field, '40')
    await userEvent.click(screen.getByRole('button', { name: 'Save 1 change' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Partial refund cannot be above the full refund.')
    expect(field).toHaveValue('40')
  })

  it('puts a setting back to its default with one button', async () => {
    open()
    const field = await screen.findByLabelText('Longest rental (days)')
    await userEvent.clear(field)
    await userEvent.type(field, '30')
    await userEvent.click(screen.getByRole('button', { name: 'Use the default: 14' }))
    expect(field).toHaveValue('14')
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled()
  })

  it('saves an empty text so a banner can be hidden', async () => {
    let body: unknown
    asStaff(
      {
        'GET /settings': json(200, { data: catalog().map((item) => (item.key === 'storefront.banner_title' ? { ...item, value: 'Big sale' } : item)) }),
        'PUT /settings': async (request: Request) => {
          body = await request.json()
          return json(200, { data: catalog() })
        },
      },
      ['settings.manage'],
    )
    renderApp('/settings')
    await userEvent.clear(await screen.findByLabelText('Banner headline'))
    await userEvent.click(screen.getByRole('button', { name: 'Save 1 change' }))
    await screen.findByText('Setting saved. It applies from the next request.')
    expect(body).toEqual({ values: { 'storefront.banner_title': '' } })
  })
})
