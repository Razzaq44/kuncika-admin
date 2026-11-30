import { useEffect } from 'react'
import { Route, Routes } from 'react-router-dom'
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
import { LoginPage } from './views/LoginPage'
import { NotFoundPage } from './views/NotFoundPage'
import { OverviewPage } from './views/OverviewPage'
import { PermissionsPage } from './views/PermissionsPage'
import { PromotionPage } from './views/PromotionPage'
import { PromotionsPage } from './views/PromotionsPage'
import { SettingsPage } from './views/SettingsPage'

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
            <Route index element={<OverviewPage />} />
            <Route element={<RequirePermission permission="booking.read" />}>
              <Route path="bookings" element={<BookingsPage />} />
              <Route path="bookings/:id" element={<BookingPage />} />
            </Route>
            <Route element={<RequirePermission permission="promotion.manage" />}>
              <Route path="promotions" element={<PromotionsPage />} />
              <Route path="promotions/new" element={<PromotionPage />} />
              <Route path="promotions/:id" element={<PromotionPage />} />
            </Route>
            <Route element={<RequirePermission permission="settings.manage" />}>
              <Route path="settings" element={<SettingsPage />} />
            </Route>
            <Route element={<RequirePermission permission="appearance.manage" />}>
              <Route path="appearance" element={<AppearancePage />} />
            </Route>
            <Route element={<RequirePermission permission="permission.manage" />}>
              <Route path="permissions" element={<PermissionsPage />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </AuthProvider>
  )
}
