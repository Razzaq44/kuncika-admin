import type { components } from './schema'
import { api, unwrap } from './client'

export type Schemas = components['schemas']
export type Profile = Schemas['Profile']
export type AdminBookingListItem = Schemas['AdminBookingListItem']
export type AdminBookingDetail = Schemas['AdminBookingDetail']
export type BookingStatus = Schemas['BookingStatus']
export type Setting = Schemas['Setting']
export type Promotion = Schemas['AdminPromotion']
export type PromotionBanner = Schemas['AdminPromotionBanner']

export const login = (email: string, password: string) => unwrap(api.POST('/auth/login', { body: { email, password } }))

export const logout = (refreshToken: string) => unwrap(api.POST('/auth/logout', { body: { refresh_token: refreshToken } }))

export const getMe = () => unwrap(api.GET('/me'))

export const updateMe = (body: Schemas['UpdateProfileRequest']) => unwrap(api.PATCH('/me', { body }))

export const changePassword = (currentPassword: string, newPassword: string) => unwrap(api.POST('/me/password', { body: { current_password: currentPassword, new_password: newPassword } }))

export type BookingFilters = { status?: BookingStatus; q?: string; review?: boolean; from?: string; to?: string; page?: number; per_page?: number }

export const listBookings = (query: BookingFilters, signal?: AbortSignal) => unwrap(api.GET('/admin/bookings', { params: { query }, signal }))

export const getBooking = (id: string, signal?: AbortSignal) => unwrap(api.GET('/admin/bookings/{id}', { params: { path: { id } }, signal }))

export const recordPickup = (id: string, body: Schemas['PickupRequest']) => unwrap(api.POST('/admin/bookings/{id}/pickup', { params: { path: { id } }, body }))

export const recordReturn = (id: string, body: Schemas['ReturnRequest']) => unwrap(api.POST('/admin/bookings/{id}/return', { params: { path: { id } }, body }))

export const completeBooking = (id: string) => unwrap(api.POST('/admin/bookings/{id}/complete', { params: { path: { id } } }))

export const cancelBooking = (id: string, body: Schemas['AdminCancelRequest']) => unwrap(api.POST('/admin/bookings/{id}/cancel', { params: { path: { id } }, body }))

export const recordRefund = (id: string, body: Schemas['RecordRefundRequest']) => unwrap(api.POST('/admin/bookings/{id}/refund', { params: { path: { id } }, body }))

export const reassignDriver = (id: string, driverId: string) => unwrap(api.PATCH('/admin/bookings/{id}/driver', { params: { path: { id } }, body: { driver_id: driverId } }))

export const getSettings = (signal?: AbortSignal) => unwrap(api.GET('/settings', { signal }))

export const updateSettings = (values: Record<string, number | string>) => unwrap(api.PUT('/settings', { body: { values } }))

export type PromotionFilters = { kind?: 'promotion' | 'voucher'; status?: 'active' | 'inactive'; q?: string; page?: number; per_page?: number }

export const listPromotions = (query: PromotionFilters, signal?: AbortSignal) => unwrap(api.GET('/admin/promotions', { params: { query }, signal }))

export const getPromotion = (id: string, signal?: AbortSignal) => unwrap(api.GET('/admin/promotions/{id}', { params: { path: { id } }, signal }))

export const createPromotion = (body: Schemas['PromotionRequest']) => unwrap(api.POST('/admin/promotions', { body }))

export const replacePromotion = (id: string, body: Schemas['PromotionRequest']) => unwrap(api.PUT('/admin/promotions/{id}', { params: { path: { id } }, body }))

export const setPromotionBanner = (id: string, body: Schemas['PromotionBannerRequest']) => unwrap(api.PUT('/admin/promotions/{id}/banner', { params: { path: { id } }, body }))

export const removePromotionBanner = (id: string) => unwrap(api.DELETE('/admin/promotions/{id}/banner', { params: { path: { id } } }))

export const setPromotionStatus = (id: string, status: 'active' | 'inactive') => unwrap(api.PATCH('/admin/promotions/{id}', { params: { path: { id } }, body: { status } }))

export const uploadBannerImage = (id: string, file: File) =>
  unwrap(
    api.POST('/admin/promotions/{id}/banner/image', {
      params: { path: { id } },
      body: { file: file as unknown as string },
      bodySerializer: () => {
        const form = new FormData()
        form.append('file', file)
        return form
      },
    }),
  )

export const removeBannerImage = (id: string) => unwrap(api.DELETE('/admin/promotions/{id}/banner/image', { params: { path: { id } } }))

export const deletePromotions = (ids: string[]) => unwrap(api.POST('/admin/promotions/delete', { body: { ids } }))

export type PermissionMatrix = Schemas['PermissionMatrixResponse']['data']
export type PermissionRole = Schemas['PermissionRole']
export type ThemeRequest = Schemas['ThemeRequest']

export const getPermissions = (signal?: AbortSignal) => unwrap(api.GET('/admin/permissions', { signal }))

export const replaceRolePermissions = (role: 'admin' | 'management' | 'superadmin', permissions: string[]) => unwrap(api.PUT('/admin/permissions/{role}', { params: { path: { role } }, body: { permissions } }))

export const getTheme = (signal?: AbortSignal) => unwrap(api.GET('/admin/theme', { signal }))

export const saveTheme = (body: ThemeRequest) => unwrap(api.PUT('/admin/theme', { body }))

export const resetTheme = () => unwrap(api.DELETE('/admin/theme'))

export const getPublicTheme = (signal?: AbortSignal) => unwrap(api.GET('/theme', { signal }))

export type AccessLogEntry = Schemas['AccessLogEntry']

export const getAccessLog = (signal?: AbortSignal) => unwrap(api.GET('/admin/access-log', { signal }))

export type TodayJob = Schemas['TodayJob']

export const getTodayFleet = (signal?: AbortSignal) => unwrap(api.GET('/admin/today/fleet', { signal }))

export const getTodayQueues = (signal?: AbortSignal, limit?: number, scope?: 'all' | 'today' | 'late') => unwrap(api.GET('/admin/today/queues', { params: { query: { limit, scope } }, signal }))

export const getSummary = (from: string, to: string, signal?: AbortSignal) => unwrap(api.GET('/reports/summary', { params: { query: { from, to } }, signal }))

export const getRevenue = (from: string, to: string, groupBy: 'day' | 'week' | 'month' = 'day', signal?: AbortSignal) =>
  unwrap(api.GET('/reports/revenue', { params: { query: { from, to, group_by: groupBy } }, signal }))

export const getTopCars = (from: string, to: string, limit: number, signal?: AbortSignal) => unwrap(api.GET('/reports/top-cars', { params: { query: { from, to, limit } }, signal }))

export const getRentalType = (from: string, to: string, signal?: AbortSignal) => unwrap(api.GET('/reports/rental-type', { params: { query: { from, to } }, signal }))

export const getUtilization = (from: string, to: string, signal?: AbortSignal) => unwrap(api.GET('/reports/utilization', { params: { query: { from, to } }, signal }))

export type SalesDetails = {
  previous_revenue: number
  previous_bookings: number
  subtotal_amount: number
  discount_amount: number
  voucher_discount_amount: number
  refund_amount: number
  promotions: { name: string; code: string | null; bookings: number; discount_amount: number }[]
}

export type OperationsReport = {
  drivers: { driver_id: string; full_name: string; phone: string; trips: number; days: number; revenue: number }[]
  deposits: {
    collected_count: number
    collected_amount: number
    returned_count: number
    returned_amount: number
    kept_amount: number
    items: {
      booking_id: string
      booking_code: string
      customer: string
      collected_amount: number
      returned_amount: number | null
      kept_amount: number
      deposit_note: string | null
    }[]
  }
}

export const getSalesDetails = (from: string, to: string, signal?: AbortSignal) =>
  unwrap(api.GET('/reports/sales-details' as never, { params: { query: { from, to } }, signal } as never)) as Promise<{ data: SalesDetails }>

export const getOperationsReport = (from: string, to: string, signal?: AbortSignal) =>
  unwrap(api.GET('/reports/operations' as never, { params: { query: { from, to } }, signal } as never)) as Promise<{ data: OperationsReport }>

export type Car = Schemas['AdminCar']
export type CarDetail = Schemas['AdminCarDetail']
export type CarPhoto = Schemas['Photo']
export type MaintenanceBlock = Schemas['Block']
export type CarRequest = Schemas['CreateCarRequest']
export type CarFilters = { status?: 'active' | 'inactive'; category?: Car['category']; q?: string; page?: number; per_page?: number }

export const listCars = (query: CarFilters, signal?: AbortSignal) => unwrap(api.GET('/admin/cars', { params: { query }, signal }))

export const getCar = (id: string, signal?: AbortSignal) => unwrap(api.GET('/admin/cars/{id}', { params: { path: { id } }, signal }))

export const createCar = (body: CarRequest) => unwrap(api.POST('/admin/cars', { body }))

export const updateCar = (id: string, body: Partial<CarRequest>) => unwrap(api.PATCH('/admin/cars/{id}', { params: { path: { id } }, body }))

export const uploadCarPhoto = (id: string, file: File) =>
  unwrap(
    api.POST('/admin/cars/{id}/photos', {
      params: { path: { id } },
      body: { file: file as unknown as string },
      bodySerializer: () => {
        const form = new FormData()
        form.append('file', file)
        return form
      },
    }),
  )

export const deleteCarPhoto = (id: string, photoId: string) => unwrap(api.DELETE('/admin/cars/{id}/photos/{photo_id}', { params: { path: { id, photo_id: photoId } } }))

export const listMaintenance = (id: string, signal?: AbortSignal) => unwrap(api.GET('/admin/cars/{id}/maintenance', { params: { path: { id } }, signal }))

export const createMaintenance = (id: string, body: { start_date: string; end_date: string; reason?: string }) => unwrap(api.POST('/admin/cars/{id}/maintenance', { params: { path: { id } }, body }))

export const deleteMaintenance = (id: string, blockId: string) => unwrap(api.DELETE('/admin/cars/{id}/maintenance/{block_id}', { params: { path: { id, block_id: blockId } } }))

export const deleteCars = (ids: string[]) => unwrap(api.POST('/admin/cars/delete', { body: { ids } }))

export const deleteCar = (id: string) => unwrap(api.DELETE('/admin/cars/{id}', { params: { path: { id } } }))

export type PromotionCar = Schemas['PromotionCar']

export const searchPromotionCars = (q: string, signal?: AbortSignal) => unwrap(api.GET('/admin/promotions/cars', { params: { query: q ? { q } : {} }, signal }))

export type CommissionRate = Schemas['CommissionRate']

export const getCommissionRates = (signal?: AbortSignal) => unwrap(api.GET('/commission/rates', { signal }))

export const replaceCommissionRates = (rates: { payment_type: string; mdr_bps: number; commission_bps: number | null }[]) => unwrap(api.PUT('/commission/rates', { body: { rates } }))

export type Driver = Schemas['Driver']

export type DriverFilters = { status?: 'active' | 'inactive'; q?: string; page?: number; per_page?: number }

export const listDrivers = (query: DriverFilters, signal?: AbortSignal) => unwrap(api.GET('/admin/drivers', { params: { query }, signal }))

export const getDriver = (id: string, signal?: AbortSignal) => unwrap(api.GET('/admin/drivers/{id}', { params: { path: { id } }, signal }))

export const createDriver = (body: Schemas['CreateDriverRequest']) => unwrap(api.POST('/admin/drivers', { body }))

export const updateDriver = (id: string, body: Schemas['UpdateDriverRequest']) => unwrap(api.PATCH('/admin/drivers/{id}', { params: { path: { id } }, body }))

export const listDriverBlocks = (id: string, signal?: AbortSignal) => unwrap(api.GET('/admin/drivers/{id}/blocks', { params: { path: { id } }, signal }))

export const createDriverBlock = (id: string, body: { start_date: string; end_date: string; reason?: string }) => unwrap(api.POST('/admin/drivers/{id}/blocks', { params: { path: { id } }, body }))

export const deleteDriverBlock = (id: string, blockId: string) => unwrap(api.DELETE('/admin/drivers/{id}/blocks/{block_id}', { params: { path: { id, block_id: blockId } } }))

export const deleteDrivers = (ids: string[]) => unwrap(api.POST('/admin/drivers/delete', { body: { ids } }))

export const deleteDriver = (id: string) => unwrap(api.DELETE('/admin/drivers/{id}', { params: { path: { id } } }))

export type DriverDocumentKind = 'license' | 'ktp'

export const uploadDriverDocument = (id: string, kind: DriverDocumentKind, file: File) =>
  unwrap(
    api.PUT('/admin/drivers/{id}/documents/{kind}', {
      params: { path: { id, kind } },
      body: { file: file as unknown as string },
      bodySerializer: () => {
        const form = new FormData()
        form.append('file', file)
        return form
      },
    }),
  )

export const getDriverDocument = (id: string, kind: DriverDocumentKind, signal?: AbortSignal) =>
  unwrap(api.GET('/admin/drivers/{id}/documents/{kind}', { params: { path: { id, kind } }, parseAs: 'blob', signal }))

export type Statement = Schemas['Statement']

export type StatementStatus = 'issued' | 'paid' | 'void'

export const getCommissionSummary = (from: string, to: string, signal?: AbortSignal) => unwrap(api.GET('/commission/summary', { params: { query: { from, to } }, signal }))

export const getCommissionEntries = (from: string, to: string, page = 1, perPage = 50, signal?: AbortSignal) =>
  unwrap(api.GET('/commission/entries', { params: { query: { from, to, page, per_page: perPage } }, signal }))

export const getStatementPreview = (periodEnd: string, signal?: AbortSignal) => unwrap(api.GET('/commission/statements/preview', { params: { query: { period_end: periodEnd } }, signal }))

export const listStatements = (query: { status?: StatementStatus; page?: number; per_page?: number }, signal?: AbortSignal) => unwrap(api.GET('/commission/statements', { params: { query }, signal }))

export const getStatement = (id: string, signal?: AbortSignal) => unwrap(api.GET('/commission/statements/{id}', { params: { path: { id } }, signal }))

export const listStatementEntries = (id: string, page: number, signal?: AbortSignal) => unwrap(api.GET('/commission/statements/{id}/entries', { params: { path: { id }, query: { page } }, signal }))

export const issueStatement = (periodEnd: string) => unwrap(api.POST('/commission/statements', { body: { period_end: periodEnd } }))

export const markStatementPaid = (id: string, reference: string) => unwrap(api.POST('/commission/statements/{id}/paid', { params: { path: { id } }, body: { reference: reference || null } }))

export const voidStatement = (id: string, reason: string) => unwrap(api.POST('/commission/statements/{id}/void', { params: { path: { id } }, body: { reason: reason || null } }))

export const uploadPickupNote = (id: string, file: File) =>
  unwrap(
    api.PUT('/admin/bookings/{id}/pickup-note', {
      params: { path: { id } },
      body: { file: file as unknown as string },
      bodySerializer: () => {
        const form = new FormData()
        form.append('file', file)
        return form
      },
    }),
  )

export const getPickupNote = (id: string, signal?: AbortSignal) => unwrap(api.GET('/admin/bookings/{id}/pickup-note', { params: { path: { id } }, parseAs: 'blob', signal }))

export type MemberListItem = Schemas['MembershipListResponse']['data'][number]

export type Member = Schemas['AdminMembershipResponse']['data']

export type MemberStatusName = Schemas['MembershipStatus']

export type MemberDocumentKind = keyof Member['documents']

export const listMembers = (query: { status?: Exclude<MemberStatusName, 'draft'>; q?: string; page?: number; per_page?: number }, signal?: AbortSignal) => unwrap(api.GET('/admin/members', { params: { query }, signal }))

export const getMember = (id: string, signal?: AbortSignal) => unwrap(api.GET('/admin/members/{id}', { params: { path: { id } }, signal }))

export const getMemberDocument = (id: string, kind: MemberDocumentKind, signal?: AbortSignal) =>
  unwrap(api.GET('/admin/members/{id}/documents/{kind}', { params: { path: { id, kind } }, parseAs: 'blob', signal }))

export const decideMember = (id: string, body: Schemas['MembershipDecisionRequest']) => unwrap(api.POST('/admin/members/{id}/status', { params: { path: { id } }, body }))
export const listStaff = (signal?: AbortSignal) => unwrap(api.GET('/admin/staff', { signal }))
export const createStaff = (body: Schemas['CreateStaffRequest']) => unwrap(api.POST('/admin/staff', { body }))
export const trackUIActivity = (body: Schemas['UIActivityRequest']) => api.POST('/admin/activity', { body })
export const listAPILogs = (query: { status?: '4xx' | '5xx'; page?: number; per_page?: number }, signal?: AbortSignal) =>
  unwrap(api.GET('/admin/api-logs', { params: { query }, signal }))
export const listActivityLogs = (query: { kind?: 'mutation' | 'ui'; page?: number; per_page?: number }, signal?: AbortSignal) =>
  unwrap(api.GET('/admin/activity-logs', { params: { query }, signal }))
