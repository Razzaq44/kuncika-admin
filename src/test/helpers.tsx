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
