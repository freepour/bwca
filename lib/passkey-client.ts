// Browser side of passkeys. See lib/passkeys.ts for how they fit in.
import { browserSupportsWebAuthn, startAuthentication, startRegistration } from '@simplewebauthn/browser'
import type { User } from '@/lib/auth'
import { noteIfLoggedOut } from '@/lib/session-client'

export function passkeysSupported(): boolean {
  return typeof window !== 'undefined' && browserSupportsWebAuthn()
}

async function post(path: string, body?: unknown) {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  return { response, data: await response.json().catch(() => ({})) }
}

// Closing the Face ID / fingerprint sheet is a choice, not an error.
function wasCancelled(error: unknown): boolean {
  return error instanceof Error && (error.name === 'NotAllowedError' || error.name === 'AbortError')
}

export type AddPasskeyResult = 'added' | 'cancelled' | 'already-added' | 'failed'

export async function addPasskey(): Promise<AddPasskeyResult> {
  try {
    const start = await post('/api/passkey/register/options')
    noteIfLoggedOut(start.response)
    if (!start.data.success) return 'failed'

    const credential = await startRegistration({ optionsJSON: start.data.options })

    const finish = await post('/api/passkey/register/verify', credential)
    return finish.data.success ? 'added' : 'failed'
  } catch (error) {
    if (wasCancelled(error)) return 'cancelled'
    // This device already holds a passkey for this person
    if (error instanceof Error && error.name === 'InvalidStateError') return 'already-added'
    console.error('Adding a passkey failed:', error)
    return 'failed'
  }
}

export type PasskeyLoginResult = { user: User } | 'cancelled' | 'failed'

export async function logInWithPasskey(): Promise<PasskeyLoginResult> {
  try {
    const start = await post('/api/passkey/login/options')
    if (!start.data.success) return 'failed'

    const credential = await startAuthentication({ optionsJSON: start.data.options })

    const finish = await post('/api/passkey/login/verify', credential)
    return finish.data.success && finish.data.user ? { user: finish.data.user } : 'failed'
  } catch (error) {
    if (wasCancelled(error)) return 'cancelled'
    console.error('Passkey login failed:', error)
    return 'failed'
  }
}

export async function countMyPasskeys(): Promise<number> {
  try {
    const response = await fetch('/api/passkey', { cache: 'no-store' })
    noteIfLoggedOut(response)
    const data = await response.json()
    return data.success ? data.count : 0
  } catch {
    return 0
  }
}

export async function removeMyPasskeys(): Promise<boolean> {
  try {
    const response = await fetch('/api/passkey', { method: 'DELETE' })
    noteIfLoggedOut(response)
    return (await response.json()).success === true
  } catch {
    return false
  }
}
