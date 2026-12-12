// Browser side of sessions. When an API call comes back 401, the session
// cookie is missing or expired: tell AuthContext so it shows the Login
// button again, instead of leaving someone "logged in" whose actions all fail.
export const SESSION_EXPIRED_EVENT = 'bwca:session-expired'

export function noteIfLoggedOut(response: Response): void {
  if (response.status === 401 && typeof window !== 'undefined') {
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
  }
}
