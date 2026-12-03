import { useEffect } from 'react'
import { Route, Routes, Navigate } from 'react-router-dom'
import { getPublicTheme } from './api/queries'
import { AuthProvider } from './auth/AuthContext'
import { RequirePermission } from './auth/RequirePermission'
import { RequireStaff } from './auth/RequireStaff'
import { Shell } from './components/Shell'
import type { Derived } from './lib/palette'
import { applySiteTheme } from './lib/siteTheme'
import { AppearancePage } from './views/AppearancePage'
import { BookingPage } from './views/BookingPage'
import { BookingsPage } from './views/BookingsPage'
import { CarPage } from './views/CarPage'
import { CarsPage } from './views/CarsPage'
import { LoginPage } from './views/LoginPage'
import { MemberPage } from './views/MemberPage'
import { MembersPage } from './views/MembersPage'
import { NotFoundPage } from './views/NotFoundPage'
import { PermissionsPage } from './views/PermissionsPage'
import { DriverPage } from './views/DriverPage'
import { DriversPage } from './views/DriversPage'
import { PromotionPage } from './views/PromotionPage'
import { PromotionsPage } from './views/PromotionsPage'
import { CommissionPage } from './views/CommissionPage'
import { ProfilePage } from './views/ProfilePage'
import { StatementPage } from './views/StatementPage'
import { StatementsPage } from './views/StatementsPage'
import { SettingsPage } from './views/SettingsPage'
import { SettingsIndex, SettingsLayout } from './views/SettingsLayout'
import { TodayPage } from './views/TodayPage'
import { WorkPage } from './views/WorkPage'

export function App() {
  useEffect(() => {
    getPublicTheme().then(
      (response) => applySiteTheme((response.data.tokens as Derived | null) ?? null),
      () => undefined,
    )
  }, [])

  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<RequireStaff />}>
          <Route element={<Shell />}>
            <Route index element={<TodayPage />} />
            <Route path="profile" element={<ProfilePage />} />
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
              </Route>
            </Route>
            <Route path="appearance" element={<Navigate to="/settings/appearance" replace />} />
            <Route path="permissions" element={<Navigate to="/settings/permissions" replace />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </AuthProvider>
  )
}
