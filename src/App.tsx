import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes, Navigate } from 'react-router-dom'
import { getPublicTheme } from './api/queries'
import { AuthProvider } from './auth/AuthContext'
import { RequirePermission } from './auth/RequirePermission'
import { RequireStaff } from './auth/RequireStaff'
import { Shell } from './components/Shell'
import type { Derived } from './lib/palette'
import { applySiteTheme } from './lib/siteTheme'
import { LoginPage } from './views/LoginPage'
import { NotFoundPage } from './views/NotFoundPage'
import { TodayPage } from './views/TodayPage'

const AppearancePage = lazy(() => import('./views/AppearancePage').then((m) => ({ default: m.AppearancePage })))
const BookingPage = lazy(() => import('./views/BookingPage').then((m) => ({ default: m.BookingPage })))
const BookingsPage = lazy(() => import('./views/BookingsPage').then((m) => ({ default: m.BookingsPage })))
const CarPage = lazy(() => import('./views/CarPage').then((m) => ({ default: m.CarPage })))
const CarsPage = lazy(() => import('./views/CarsPage').then((m) => ({ default: m.CarsPage })))
const CommissionPage = lazy(() => import('./views/CommissionPage').then((m) => ({ default: m.CommissionPage })))
const DriverPage = lazy(() => import('./views/DriverPage').then((m) => ({ default: m.DriverPage })))
const DriversPage = lazy(() => import('./views/DriversPage').then((m) => ({ default: m.DriversPage })))
const MemberPage = lazy(() => import('./views/MemberPage').then((m) => ({ default: m.MemberPage })))
const MembersPage = lazy(() => import('./views/MembersPage').then((m) => ({ default: m.MembersPage })))
const PermissionsPage = lazy(() => import('./views/PermissionsPage').then((m) => ({ default: m.PermissionsPage })))
const ProfilePage = lazy(() => import('./views/ProfilePage').then((m) => ({ default: m.ProfilePage })))
const PromotionPage = lazy(() => import('./views/PromotionPage').then((m) => ({ default: m.PromotionPage })))
const PromotionsPage = lazy(() => import('./views/PromotionsPage').then((m) => ({ default: m.PromotionsPage })))
const ReportsLayout = lazy(() => import('./views/ReportsLayout').then((m) => ({ default: m.ReportsLayout })))
const ReportsIndex = lazy(() => import('./views/ReportsLayout').then((m) => ({ default: m.ReportsIndex })))
const SalesReportPage = lazy(() => import('./views/ReportsPage').then((m) => ({ default: m.SalesReportPage })))
const DailyReportPage = lazy(() => import('./views/ReportsPage').then((m) => ({ default: m.DailyReportPage })))
const CarsReportPage = lazy(() => import('./views/ReportsPage').then((m) => ({ default: m.CarsReportPage })))
const DriversReportPage = lazy(() => import('./views/ReportsPage').then((m) => ({ default: m.DriversReportPage })))
const SettlementReportPage = lazy(() => import('./views/ReportsPage').then((m) => ({ default: m.SettlementReportPage })))
const SettingsPage = lazy(() => import('./views/SettingsPage').then((m) => ({ default: m.SettingsPage })))
const SettingsLayout = lazy(() => import('./views/SettingsLayout').then((m) => ({ default: m.SettingsLayout })))
const SettingsIndex = lazy(() => import('./views/SettingsLayout').then((m) => ({ default: m.SettingsIndex })))
const StaffPage = lazy(() => import('./views/StaffPage').then((m) => ({ default: m.StaffPage })))
const LogsPage = lazy(() => import('./views/LogsPage').then((m) => ({ default: m.LogsPage })))
const StatementPage = lazy(() => import('./views/StatementPage').then((m) => ({ default: m.StatementPage })))
const StatementsPage = lazy(() => import('./views/StatementsPage').then((m) => ({ default: m.StatementsPage })))
const WorkPage = lazy(() => import('./views/WorkPage').then((m) => ({ default: m.WorkPage })))

export function App() {
  useEffect(() => {
    getPublicTheme().then(
      (response) => applySiteTheme((response.data.tokens as Derived | null) ?? null),
      () => undefined,
    )
  }, [])

  return (
    <AuthProvider>
      <Suspense fallback={<p className="visually-hidden" role="status">Loading</p>}>
        <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<RequireStaff />}>
          <Route element={<Shell />}>
            <Route index element={<TodayPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="reports" element={<ReportsLayout />}>
              <Route index element={<ReportsIndex />} />
              <Route element={<RequirePermission permission="report.revenue.read" />}>
                <Route path="sales" element={<SalesReportPage />} />
                <Route path="daily" element={<DailyReportPage />} />
              </Route>
              <Route element={<RequirePermission permission="report.fleet.read" />}>
                <Route path="cars" element={<CarsReportPage />} />
                <Route path="drivers" element={<DriversReportPage />} />
              </Route>
              <Route element={<RequirePermission permission="commission.read" />}>
                <Route path="settlement" element={<SettlementReportPage />} />
              </Route>
            </Route>
            <Route element={<RequirePermission permission="booking.read" />}>
              <Route path="work" element={<WorkPage />} />
              <Route path="bookings" element={<BookingsPage />} />
              <Route path="bookings/:id" element={<BookingPage />} />
            </Route>
            <Route element={<RequirePermission permission="car.read" />}>
              <Route path="cars" element={<CarsPage />} />
              <Route path="cars/new" element={<CarPage />} />
              <Route path="cars/:id" element={<CarPage />} />
            </Route>
            <Route element={<RequirePermission permission="driver.read" />}>
              <Route path="drivers" element={<DriversPage />} />
              <Route path="drivers/new" element={<DriverPage />} />
              <Route path="drivers/:id" element={<DriverPage />} />
            </Route>
            <Route element={<RequirePermission permission="member.read" />}>
              <Route path="members" element={<MembersPage />} />
              <Route path="members/:id" element={<MemberPage />} />
            </Route>
            <Route element={<RequirePermission permission="commission.read" />}>
              <Route path="commission" element={<StatementsPage />} />
              <Route path="commission/:id" element={<StatementPage />} />
            </Route>
            <Route element={<RequirePermission permission="promotion.manage" />}>
              <Route path="promotions" element={<PromotionsPage key="promotion" kind="promotion" />} />
              <Route path="promotions/new" element={<PromotionPage key="promotion" kind="promotion" />} />
              <Route path="promotions/:id" element={<PromotionPage key="promotion" kind="promotion" />} />
            </Route>
            <Route element={<RequirePermission permission="voucher.manage" />}>
              <Route path="vouchers" element={<PromotionsPage key="voucher" kind="voucher" />} />
              <Route path="vouchers/new" element={<PromotionPage key="voucher" kind="voucher" />} />
              <Route path="vouchers/:id" element={<PromotionPage key="voucher" kind="voucher" />} />
            </Route>
            <Route path="settings" element={<SettingsLayout />}>
              <Route index element={<SettingsIndex />} />
              <Route element={<RequirePermission permission="settings.manage" />}>
                <Route path="general" element={<SettingsPage only="general" />} />
                <Route path="booking" element={<SettingsPage only="booking" />} />
                <Route path="refunds" element={<SettingsPage only="refund" />} />
                <Route path="commission" element={<CommissionPage />} />
              </Route>
              <Route element={<RequirePermission permission="appearance.manage" />}>
                <Route path="appearance" element={<AppearancePage />} />
              </Route>
              <Route element={<RequirePermission permission="permission.manage" />}>
                <Route path="permissions" element={<PermissionsPage />} />
                <Route path="staff" element={<StaffPage />} />
                <Route path="logs" element={<LogsPage />} />
              </Route>
            </Route>
            <Route path="appearance" element={<Navigate to="/settings/appearance" replace />} />
            <Route path="permissions" element={<Navigate to="/settings/permissions" replace />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
        </Routes>
      </Suspense>
    </AuthProvider>
  )
}
