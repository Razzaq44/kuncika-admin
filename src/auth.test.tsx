import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { getAccessToken, getRefreshToken } from './api/session'
import { json, mockApi, pair, profile, renderApp } from './test/helpers'

async function signIn() {
  await userEvent.type(screen.getByLabelText('Email address'), 'admin@example.test')
  await userEvent.type(screen.getByLabelText('Password'), 'a-long-password')
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
}

describe('signing in', () => {
  it('sends a visitor to the sign-in page and back to the page they asked for', async () => {
    mockApi({ 'POST /auth/login': pair('admin'), 'GET /me': profile('admin', ['car.read']) })
    renderApp('/some/place')
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    await signIn()
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })

  it('opens the overview for staff and lists what the role may do', async () => {
    mockApi({ 'POST /auth/login': pair('admin'), 'GET /me': profile('admin', ['car.read', 'booking.read']) })
    renderApp('/login')
    await signIn()
    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeInTheDocument()
    expect(screen.getByText('View cars')).toBeInTheDocument()
    expect(screen.getByText('View bookings')).toBeInTheDocument()
    expect(screen.getByText('Admin')).toBeInTheDocument()
    expect(getAccessToken()).toBe('access-1')
    expect(getRefreshToken()).toBe('refresh-1')
  })

  it('turns a customer away and keeps no session', async () => {
    const calls = mockApi({ 'POST /auth/login': pair('customer') })
    renderApp('/login')
    await signIn()
    expect(await screen.findByRole('alert')).toHaveTextContent('does not have back-office access')
    expect(getAccessToken()).toBeNull()
    expect(getRefreshToken()).toBeNull()
    expect(calls.some((call) => call.path === '/me')).toBe(false)
  })

  it('shows the API message for a wrong password and keeps the typed email', async () => {
    mockApi({ 'POST /auth/login': json(401, { error: { code: 'invalid_credentials', message: 'The email or password is wrong.' } }) })
    renderApp('/login')
    await signIn()
    expect(await screen.findByRole('alert')).toHaveTextContent('The email or password is wrong.')
    expect(screen.getByLabelText('Email address')).toHaveValue('admin@example.test')
  })

  it('asks for both fields before calling the API', async () => {
    const calls = mockApi({})
    renderApp('/login')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter your email address and password.')
    expect(calls.filter((call) => call.path !== '/theme')).toHaveLength(0)
  })

  it('reports a network failure in words', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('failed')))
    renderApp('/login')
    await signIn()
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server')
  })
})

describe('the sign-in page', () => {
  it('shows the product name, what it is for and the copyright', async () => {
    mockApi({})
    renderApp('/login')
    expect(screen.getByLabelText('Go Rent', { selector: 'section' })).toHaveTextContent('Back office for vehicle rental partners')
    expect(screen.getByText(`© ${new Date().getFullYear()} Go Rent. All rights reserved.`)).toBeInTheDocument()
    expect(screen.getByText('For staff accounts. Customers rent cars on the storefront.')).toBeInTheDocument()
  })

  it('shows the copyright inside the back office too', async () => {
    mockApi({ 'POST /auth/login': pair('admin'), 'GET /me': profile('admin', ['car.read']) })
    renderApp('/login')
    await signIn()
    await screen.findByRole('heading', { name: 'Overview' })
    expect(screen.getByText(/All rights reserved\./)).toBeInTheDocument()
  })
})

describe('the session', () => {
  it('restores a staff session from the stored refresh token', async () => {
    localStorage.setItem('rentcar.admin.refresh', 'old-refresh')
    mockApi({
      'POST /auth/refresh': json(200, { data: { access_token: 'access-2', refresh_token: 'refresh-2', expires_in: 900, user: { id: 'u1' } } }),
      'GET /me': profile('management', ['report.revenue.read']),
    })
    renderApp('/')
    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeInTheDocument()
    expect(screen.getByText('Revenue reports')).toBeInTheDocument()
    expect(getRefreshToken()).toBe('refresh-2')
  })

  it('drops a stored session that belongs to a customer', async () => {
    localStorage.setItem('rentcar.admin.refresh', 'old-refresh')
    mockApi({
      'POST /auth/refresh': json(200, { data: { access_token: 'access-2', refresh_token: 'refresh-2', expires_in: 900, user: { id: 'u1' } } }),
      'GET /me': profile('customer', []),
    })
    renderApp('/')
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(getRefreshToken()).toBeNull()
  })

  it('signs out and returns to the sign-in page', async () => {
    mockApi({ 'POST /auth/login': pair('superadmin'), 'GET /me': profile('superadmin', ['settings.manage']), 'POST /auth/logout': json(204, {}) })
    renderApp('/login')
    await signIn()
    await screen.findByRole('heading', { name: 'Overview' })
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(getRefreshToken()).toBeNull()
  })
})
