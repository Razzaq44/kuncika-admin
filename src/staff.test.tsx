import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { asStaff, json, renderApp } from './test/helpers'

describe('staff management', () => {
  it('hides staff page from roles without permission.manage', async () => {
    asStaff({}, ['car.read'])
    renderApp('/settings/staff')
    expect(await screen.findByText(/No access/i)).toBeInTheDocument()
  })

  it('lists staff and creates a new account with the chosen role', async () => {
    let createdBody: Record<string, unknown> | null = null
    asStaff(
      {
        'GET /admin/staff': json(200, {
          data: [
            {
              id: '11111111-1111-1111-1111-111111111111',
              email: 'owner@kuncika.com',
              full_name: 'Owner',
              phone: null,
              role: 'superadmin',
              email_verified: true,
              permissions: ['permission.manage'],
            },
          ],
        }),
        'POST /admin/staff': async (request) => {
          createdBody = (await request.json()) as Record<string, unknown>
          return json(201, {
            data: {
              id: '22222222-2222-2222-2222-222222222222',
              email: 'mgr@kuncika.com',
              full_name: 'Manager',
              phone: null,
              role: 'management',
              email_verified: true,
              permissions: [],
            },
          })
        },
      },
      ['permission.manage'],
    )

    const user = userEvent.setup()
    renderApp('/settings/staff')

    expect(await screen.findByText('owner@kuncika.com')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Full name'), 'Manager')
    await user.type(screen.getByLabelText('Email'), 'mgr@kuncika.com')
    await user.type(screen.getByLabelText('Password'), 'secret-pass-1')
    await user.selectOptions(screen.getByLabelText('Role'), 'management')
    await user.click(screen.getByRole('button', { name: 'Create staff account' }))

    await waitFor(() => expect(createdBody).not.toBeNull())
    expect(createdBody).toEqual({
      full_name: 'Manager',
      email: 'mgr@kuncika.com',
      password: 'secret-pass-1',
      role: 'management',
    })
    expect(await screen.findByText(/Created Management account for mgr@kuncika.com/)).toBeInTheDocument()
  })
})
