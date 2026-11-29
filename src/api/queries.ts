import type { components } from './schema'
import { api, unwrap } from './client'

export type Profile = components['schemas']['Profile']

export const login = (email: string, password: string) => unwrap(api.POST('/auth/login', { body: { email, password } }))

export const logout = (refreshToken: string) => unwrap(api.POST('/auth/logout', { body: { refresh_token: refreshToken } }))

export const getMe = () => unwrap(api.GET('/me'))
