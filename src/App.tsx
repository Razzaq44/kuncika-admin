import { Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { RequireStaff } from './auth/RequireStaff'
import { Shell } from './components/Shell'
import { LoginPage } from './views/LoginPage'
import { NotFoundPage } from './views/NotFoundPage'
import { OverviewPage } from './views/OverviewPage'

export function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<RequireStaff />}>
          <Route element={<Shell />}>
            <Route index element={<OverviewPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </AuthProvider>
  )
}
