import type { components } from './schema'
import { api, unwrap } from './client'

export type Schemas = components['schemas']
export type Profile = Schemas['Profile']
export type AdminBookingListItem = Schemas['AdminBookingListItem']
export type AdminBookingDetail = Schemas['AdminBookingDetail']
export type BookingStatus = Schemas['BookingStatus']
export type Setting = Schemas['Setting']

export const login = (email: string, password: string) => unwrap(api.POST('/auth/login', { body: { email, password } }))

export const logout = (refreshToken: string) => unwrap(api.POST('/auth/logout', { body: { refresh_token: refreshToken } }))

export const getMe = () => unwrap(api.GET('/me'))

export type BookingFilters = { status?: BookingStatus; q?: string; review?: boolean; from?: string; to?: string; page?: number; per_page?: number }

export const listBookings = (query: BookingFilters, signal?: AbortSignal) => unwrap(api.GET('/admin/bookings', { params: { query }, signal }))

export const getBooking = (id: string, signal?: AbortSignal) => unwrap(api.GET('/admin/bookings/{id}', { params: { path: { id } }, signal }))

export const recordPickup = (id: string, body: Schemas['PickupRequest']) => unwrap(api.POST('/admin/bookings/{id}/pickup', { params: { path: { id } }, body }))

export const recordReturn = (id: string, body: Schemas['ReturnRequest']) => unwrap(api.POST('/admin/bookings/{id}/return', { params: { path: { id } }, body }))

export const completeBooking = (id: string) => unwrap(api.POST('/admin/bookings/{id}/complete', { params: { path: { id } } }))

export const cancelBooking = (id: string, body: Schemas['AdminCancelRequest']) => unwrap(api.POST('/admin/bookings/{id}/cancel', { params: { path: { id } }, body }))

export const recordRefund = (id: string, body: Schemas['RecordRefundRequest']) => unwrap(api.POST('/admin/bookings/{id}/refund', { params: { path: { id } }, body }))

export const getSettings = (signal?: AbortSignal) => unwrap(api.GET('/settings', { signal }))

export const updateSettings = (values: Record<string, number | string>) => unwrap(api.PUT('/settings', { body: { values } }))
