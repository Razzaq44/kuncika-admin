const refreshKey = 'rentcar.admin.refresh'

let accessToken: string | null = null

export function getAccessToken(): string | null {
  return accessToken
}

export function getRefreshToken(): string | null {
  try {
    return localStorage.getItem(refreshKey)
  } catch {
    return null
  }
}

export function setTokens(access: string, refresh: string): void {
  accessToken = access
  try {
    localStorage.setItem(refreshKey, refresh)
  } catch {
    // The session still works for this page load when storage is blocked.
  }
}

export function clearTokens(): void {
  accessToken = null
  try {
    localStorage.removeItem(refreshKey)
  } catch {
    // Nothing to remove when storage is blocked.
  }
}
