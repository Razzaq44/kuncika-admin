import { Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { RequirePermission } from './auth/RequirePermission'
import { RequireStaff } from './auth/RequireStaff'
import { Shell } from './components/Shell'
import { BookingPage } from './views/BookingPage'
import { BookingsPage } from './views/BookingsPage'
import { LoginPage } from './views/LoginPage'
import { NotFoundPage } from './views/NotFoundPage'
import { OverviewPage } from './views/OverviewPage'
import { PromotionPage } from './views/PromotionPage'
import { PromotionsPage } from './views/PromotionsPage'
import { SettingsPage } from './views/SettingsPage'

export function App() {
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
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </AuthProvider>
  )
}
