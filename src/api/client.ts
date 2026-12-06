import createClient, { type Middleware } from 'openapi-fetch'
import { ApiError, asApiError, toApiError } from './errors'
import type { paths } from './schema'
import { clearTokens, getAccessToken, getRefreshToken, setTokens } from './session'

const apiPath = '/api/v1'
const apiOrigin = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') || globalThis.location.origin
const apiBase = `${apiOrigin}${apiPath}`
const unrefreshable = ['/auth/login', '/auth/refresh', '/auth/logout']

let refreshing: Promise<boolean> | null = null

async function refreshOnce(): Promise<boolean> {
  const used = getRefreshToken()
  if (!used) return false
  try {
    const response = await globalThis.fetch(`${apiBase}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: used }),
    })
    if (!response.ok) {
      if (response.status === 400 || response.status === 401) clearTokens()
      return false
    }
    const body = (await response.json()) as { data: { access_token: string; refresh_token: string } }
    setTokens(body.data.access_token, body.data.refresh_token)
    return true
  } catch {
    return false
  }
}

export function refreshSession(): Promise<boolean> {
  refreshing ??= refreshOnce().finally(() => {
    refreshing = null
  })
  return refreshing
}

const originals = new WeakMap<Request, Request>()

const middleware: Middleware = {
  onRequest({ request }) {
    originals.set(request, request.clone())
    const token = getAccessToken()
    if (token && !request.headers.has('Authorization')) request.headers.set('Authorization', `Bearer ${token}`)
    return request
  },
  async onResponse({ request, response }) {
    const path = new URL(request.url, 'http://localhost').pathname.replace(apiPath, '')
    if (response.status !== 401 || unrefreshable.includes(path) || !getRefreshToken()) return response
    if (!(await refreshSession())) return response
    const retry = originals.get(request)
    if (!retry) return response
    retry.headers.set('Authorization', `Bearer ${getAccessToken()}`)
    return globalThis.fetch(retry)
  },
}

export const api = createClient<paths>({ baseUrl: apiBase, fetch: (request) => globalThis.fetch(request) })
api.use(middleware)

type Result<T> = { data?: T; error?: unknown; response: Response }

export async function unwrap<T>(pending: Promise<Result<T>>): Promise<T> {
  let result: Result<T>
  try {
    result = await pending
  } catch (error) {
    throw asApiError(error)
  }
  if (result.error !== undefined || result.data === undefined) {
    if (result.response.status === 204 || (result.response.ok && result.data === undefined)) return undefined as T
    throw toApiError(result.response.status, result.error)
  }
  return result.data
}

export { ApiError }
