import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { asStaff, json, renderApp, staffUser } from './test/helpers'

describe('the profile page', () => {
  it('opens from the account area and shows the name, email and role', async () => {
    asStaff({}, ['booking.read'])
    renderApp('/')
    const side = await screen.findByRole('complementary')
    await userEvent.click(within(side).getByRole('link', { name: 'Your profile' }))
    expect(await screen.findByRole('heading', { name: 'Profile' })).toBeInTheDocument()
    expect(screen.getByLabelText('Full name')).toHaveValue('Sari Admin')
    expect(screen.getByLabelText('Email')).toHaveAttribute('readonly')
  })

  it('saves a new name and phone and updates the account area', async () => {
    let body: unknown
    asStaff(
      {
        'PATCH /me': async (request: Request) => {
          body = await request.json()
          return json(200, { data: { ...staffUser('admin'), full_name: 'Sari Dewi', phone: '0812', permissions: ['booking.read'] } })
        },
      },
      ['booking.read'],
    )
    renderApp('/profile')
    const name = await screen.findByLabelText('Full name')
    await userEvent.clear(name)
    await userEvent.type(name, 'Sari Dewi')
    await userEvent.type(screen.getByLabelText('Phone (optional)'), '0812')
    await userEvent.click(screen.getByRole('button', { name: 'Save profile' }))
    expect(await screen.findByText('Profile saved.')).toBeInTheDocument()
    expect(body).toEqual({ full_name: 'Sari Dewi', phone: '0812' })
    expect(within(screen.getByRole('complementary')).getByText('Sari Dewi')).toBeInTheDocument()
  })

  it('puts the cursor in the name field when it is empty', async () => {
    const calls = asStaff({}, ['booking.read'])
    renderApp('/profile')
    const name = await screen.findByLabelText('Full name')
    await userEvent.clear(name)
    await userEvent.click(screen.getByRole('button', { name: 'Save profile' }))
    expect(await screen.findByText('Enter your name.')).toBeInTheDocument()
    await waitFor(() => expect(name).toHaveFocus())
    expect(calls.some((call) => call.method === 'PATCH')).toBe(false)
  })

  it('changes the password and signs out, since every session is revoked', async () => {
    let body: unknown
    asStaff(
      {
        'POST /me/password': async (request: Request) => {
          body = await request.json()
          return json(204, null)
        },
        'POST /auth/logout': json(204, null),
      },
      ['booking.read'],
    )
    renderApp('/profile')
    await userEvent.type(await screen.findByLabelText('Current password'), 'old-password')
    await userEvent.type(screen.getByLabelText('New password'), 'new-password-1')
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }))
    expect(await screen.findByText(/Password changed/)).toBeInTheDocument()
    expect(body).toEqual({ current_password: 'old-password', new_password: 'new-password-1' })
    await userEvent.click(screen.getByRole('button', { name: 'OK' }))
    expect(await screen.findByRole('button', { name: /Sign in/ })).toBeInTheDocument()
  })

  it('refuses a short new password next to its field', async () => {
    asStaff({}, ['booking.read'])
    renderApp('/profile')
    await userEvent.type(await screen.findByLabelText('Current password'), 'old-password')
    await userEvent.type(screen.getByLabelText('New password'), 'short')
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }))
    expect(await screen.findByText('The new password needs at least 8 characters.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText('New password')).toHaveFocus())
  })
})
