import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import { App } from '../App'

type Handler = (request: Request) => Response | Promise<Response>

export const json = (status: number, body: unknown): Response =>
  status === 204 ? new Response(null, { status }) : new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

export function mockApi(routes: Record<string, Handler | Response>) {
  const calls: { method: string; path: string }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: Request | string, init?: RequestInit) => {
      const request = typeof input === 'string' ? new Request(new URL(input, 'http://localhost:3000'), init) : input
      const path = new URL(request.url).pathname.replace('/api/v1', '')
      calls.push({ method: request.method, path })
      const handler = routes[`${request.method} ${path}`]
      if (!handler) return json(404, { error: { code: 'not_found', message: 'No such route' } })
      return typeof handler === 'function' ? handler(request) : handler.clone()
    }),
  )
  return calls
}

export function renderApp(route = '/') {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <App />
    </MemoryRouter>,
  )
}

export const staffUser = (role: string) => ({ id: 'u1', email: `${role}@example.test`, full_name: 'Sari Admin', phone: null, role, email_verified: true })

export const pair = (role: string) => json(200, { data: { access_token: 'access-1', refresh_token: 'refresh-1', expires_in: 900, user: staffUser(role) } })

export const profile = (role: string, permissions: string[]) => json(200, { data: { ...staffUser(role), permissions } })

const allPermissions = ['car.read', 'booking.read', 'booking.pickup', 'booking.return', 'booking.complete', 'booking.cancel', 'refund.override']

export function asStaff(routes: Record<string, Handler | Response>, permissions: string[] = allPermissions) {
  localStorage.setItem('rentcar.admin.refresh', 'stored-refresh')
  return mockApi({
    'POST /auth/refresh': json(200, { data: { access_token: 'access-9', refresh_token: 'refresh-9', expires_in: 900, user: staffUser('admin') } }),
    'GET /me': profile('admin', permissions),
    ...routes,
  })
}

export const listItem = (overrides: Record<string, unknown> = {}) => ({
  id: 'b1',
  code: 'RC-20261130-ABCDEF',
  status: 'confirmed',
  car_id: 'c1',
  driver_id: null,
  rental_type: 'self_drive',
  start_date: '2027-02-10',
  end_date: '2027-02-12',
  days: 2,
  daily_rate: 350000,
  driver_daily_fee: 0,
  subtotal_amount: 700000,
  discount_amount: 0,
  total_amount: 700000,
  promotion: null,
  hold_expires_at: null,
  created_at: '2026-11-30T01:00:00Z',
  car: { slug: 'honda-brio-2023', brand: 'Honda', model: 'Brio', thumbnail_url: null },
  customer: { id: 'u9', full_name: 'Budi Santoso', email: 'budi@example.test', phone: '0811' },
  payment_status: 'paid',
  needs_review: false,
  ...overrides,
})

export const detail = (overrides: Record<string, unknown> = {}) => ({
  ...listItem(),
  late_fee: 0,
  driver_overtime_fee: 0,
  cancel_reason: null,
  cancelled_by: null,
  cancelled_at: null,
  pickup_note: false,
  driver: null,
  payments: [{ id: 'p1', order_id: 'RC-ORDER-1', status: 'paid', gross_amount: 700000, refund_amount: 0, payment_type: 'qris', paid_at: '2026-11-30T01:05:00Z', created_at: '2026-11-30T01:01:00Z' }],
  handovers: [],
  events: [{ from_status: null, to_status: 'held', actor_id: null, note: null, created_at: '2026-11-30T01:00:00Z' }],
  ...overrides,
})

export const list = (items: unknown[], meta: Record<string, number> = {}) => json(200, { data: items, meta: { page: 1, per_page: 20, total: items.length, ...meta } })
