import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { asStaff, json, renderApp } from './test/helpers'

describe('audit logs page', () => {
  it('hides logs page from roles without permission.manage', async () => {
    asStaff({}, ['car.read'])
    renderApp('/settings/logs')
    expect(await screen.findByText(/No access/i)).toBeInTheDocument()
  })

  it('shows activity logs with before/after diff and switches to API errors tab', async () => {
    asStaff(
      {
        'GET /admin/activity-logs': json(200, {
          data: [
            {
              id: 1,
              actor_id: 1,
              actor_email: 'admin@kuncika.com',
              actor_role: 'admin',
              action: 'cars.update',
              target_type: 'cars',
              target_id: 'car-1',
              before_data: { daily_rate: 300000 },
              after_data: { daily_rate: 350000 },
              path: '/api/v1/admin/cars/car-1',
              created_at: '2026-12-10T08:00:00Z',
            },
          ],
          meta: { page: 1, per_page: 25, total: 1 },
        }),
        'GET /admin/api-logs': json(200, {
          data: [
            {
              id: 2,
              request_id: 'req-abc-123',
              method: 'GET',
              path: '/api/v1/cars/missing',
              status: 404,
              user_id: null,
              ip: '127.0.0.1',
              error_code: 'not_found',
              error_message: 'Car not found',
              duration_ms: 12,
              created_at: '2026-12-10T08:05:00Z',
            },
          ],
          meta: { page: 1, per_page: 25, total: 1 },
        }),
      },
      ['permission.manage'],
    )

    const user = userEvent.setup()
    renderApp('/settings/logs')

    expect(await screen.findByText('cars.update')).toBeInTheDocument()
    expect(screen.getByText(/300000.*350000/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'API errors (3d)' }))
    expect(await screen.findByText('req-abc-123')).toBeInTheDocument()
    expect(screen.getByText(/GET \/api\/v1\/cars\/missing/)).toBeInTheDocument()
  })
})
