// Server-side sessions. Logging in sets a signed cookie; every route that
// changes anything checks it. Without this the password only gated the UI:
// the API itself would delete or upload for anyone who asked.
//
// Server-only: imports node's crypto. Never import this from a client component.
import crypto from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { User, getUserByUsername } from '@/lib/auth'
import { getTripPassword } from '@/lib/trip'

export const SESSION_COOKIE = 'bwca_session'
// A year. Four friends and a photo album: nobody wants to log in every week.
const MAX_AGE_SECONDS = 60 * 60 * 24 * 365

// Derived from the shared password, so there's nothing new to configure and
// changing the password signs everyone out. SESSION_SECRET overrides it.
function signingKey(): Buffer {
  const base = process.env.SESSION_SECRET || getTripPassword()
  return crypto.createHash('sha256').update(`bwca-session:${base}`).digest()
}

// Also signs the short-lived passkey challenge cookie (lib/passkeys.ts).
export function sign(payload: string): string {
  return crypto.createHmac('sha256', signingKey()).update(payload).digest('base64url')
}

export function createSessionToken(user: User, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ u: user.username, iat: Math.floor(now / 1000) })).toString('base64url')
  return `${payload}.${sign(payload)}`
}

export function verifySessionToken(token: string | undefined, now = Date.now()): User | null {
  if (!token) return null
  const [payload, signature, ...rest] = token.split('.')
  if (!payload || !signature || rest.length) return null

  const given = Buffer.from(signature)
  const expected = Buffer.from(sign(payload))
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null

  try {
    const { u, iat } = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    if (typeof u !== 'string' || typeof iat !== 'number') return null
    if (now / 1000 - iat > MAX_AGE_SECONDS) return null
    return getUserByUsername(u)
  } catch {
    return null
  }
}

export function getSessionUser(request: NextRequest): User | null {
  return verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value)
}

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
}

export function setSessionCookie(response: NextResponse, user: User): void {
  response.cookies.set(SESSION_COOKIE, createSessionToken(user), { ...cookieOptions, maxAge: MAX_AGE_SECONDS })
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE, '', { ...cookieOptions, maxAge: 0 })
}

export function notLoggedIn(): NextResponse {
  return NextResponse.json(
    { success: false, error: 'Please log in again.' },
    { status: 401 }
  )
}
