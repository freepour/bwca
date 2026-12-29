// Passkeys: logging in with Face ID, a fingerprint or a device PIN instead of
// typing the shared password.
//
// The password still decides who is in the group. You log in with it once,
// add a passkey from the user menu, and after that the device vouches for
// you. A passkey belongs to one person, so it also replaces the username.
//
// Server only.
import { NextRequest, NextResponse } from 'next/server'
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server'
import { isoBase64URL } from '@simplewebauthn/server/helpers'
import { User, getUserByUsername } from '@/lib/auth'
import { sign } from '@/lib/session'
import { listPasskeys, savePasskey } from '@/lib/passkey-store'
import { TRIP_NAME } from '@/lib/trip'

const CHALLENGE_COOKIE = 'passkey_challenge'
const CHALLENGE_SECONDS = 5 * 60

// A passkey is bound to the site it was made on, and the browser enforces
// that. We take the site from the Host header (never X-Forwarded-Host, which
// a proxy in the middle could set to its own name).
function relyingParty(request: NextRequest) {
  const host = request.headers.get('host') || request.nextUrl.host
  const hostname = host.replace(/:\d+$/, '')
  const local = hostname === 'localhost' || hostname === '127.0.0.1'
  return {
    origin: `${local ? 'http' : 'https'}://${host}`,
    // www and the bare domain share passkeys
    rpID: hostname.replace(/^www\./, ''),
  }
}

// The challenge has to survive between "give me options" and "here's my
// answer" without a database: it rides in a signed, short-lived cookie. The
// purpose is signed in too, so a login challenge can't be replayed to add a
// passkey or the other way round.
type Purpose = 'register' | 'login'

function setChallenge(response: NextResponse, purpose: Purpose, challenge: string): void {
  const payload = `${purpose}.${challenge}.${Math.floor(Date.now() / 1000) + CHALLENGE_SECONDS}`
  response.cookies.set(CHALLENGE_COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/api/passkey',
    maxAge: CHALLENGE_SECONDS,
  })
}

function readChallenge(request: NextRequest, purpose: Purpose): string | null {
  const value = request.cookies.get(CHALLENGE_COOKIE)?.value
  if (!value) return null
  const cut = value.lastIndexOf('.')
  const payload = value.slice(0, cut)
  if (value.slice(cut + 1) !== sign(payload)) return null
  const [cookiePurpose, challenge, expires] = payload.split('.')
  if (cookiePurpose !== purpose || !challenge) return null
  if (!(Number(expires) > Date.now() / 1000)) return null
  return challenge
}

// One use only, whether it worked or not.
export function clearChallenge(response: NextResponse): void {
  response.cookies.set(CHALLENGE_COOKIE, '', { path: '/api/passkey', maxAge: 0 })
}

export async function registrationOptions(request: NextRequest, user: User): Promise<NextResponse> {
  const { rpID } = relyingParty(request)
  const existing = (await listPasskeys()).filter(p => p.username === user.username)

  const options = await generateRegistrationOptions({
    rpName: TRIP_NAME,
    rpID,
    userName: user.displayName,
    userDisplayName: user.displayName,
    userID: new TextEncoder().encode(user.username),
    attestationType: 'none',
    // Don't offer to make a second passkey on a device that already has one
    excludeCredentials: existing.map(p => ({ id: p.id, transports: p.transports as any })),
    authenticatorSelection: {
      // "Discoverable": the device remembers who it's for, so logging in
      // needs no username.
      residentKey: 'required',
      userVerification: 'preferred',
    },
  })

  const response = NextResponse.json({ success: true, options })
  setChallenge(response, 'register', options.challenge)
  return response
}

export async function finishRegistration(request: NextRequest, user: User, credential: any): Promise<boolean> {
  const expectedChallenge = readChallenge(request, 'register')
  if (!expectedChallenge) return false
  const { origin, rpID } = relyingParty(request)

  const result = await verifyRegistrationResponse({
    response: credential,
    expectedChallenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
    requireUserVerification: false,
  })
  if (!result.verified || !result.registrationInfo) return false

  const { id, publicKey } = result.registrationInfo.credential
  await savePasskey({
    id,
    username: user.username,
    publicKey: isoBase64URL.fromBuffer(publicKey),
    transports: credential?.response?.transports,
    createdAt: new Date().toISOString(),
  })
  return true
}

export async function loginOptions(request: NextRequest): Promise<NextResponse> {
  const { rpID } = relyingParty(request)
  // No list of allowed passkeys: the device offers whichever it holds for
  // this site, and we don't reveal who has registered one.
  const options = await generateAuthenticationOptions({ rpID, userVerification: 'preferred' })
  const response = NextResponse.json({ success: true, options })
  setChallenge(response, 'login', options.challenge)
  return response
}

export async function finishLogin(request: NextRequest, credential: any): Promise<User | null> {
  const expectedChallenge = readChallenge(request, 'login')
  if (!expectedChallenge || typeof credential?.id !== 'string') return null

  const passkey = (await listPasskeys()).find(p => p.id === credential.id)
  if (!passkey) return null
  // Someone dropped from the trip's list loses their passkeys with it
  const user = getUserByUsername(passkey.username)
  if (!user) return null

  const { origin, rpID } = relyingParty(request)
  const result = await verifyAuthenticationResponse({
    response: credential,
    expectedChallenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
    requireUserVerification: false,
    credential: {
      id: passkey.id,
      publicKey: isoBase64URL.toBuffer(passkey.publicKey),
      // Sign counts aren't tracked. Passkeys synced through iCloud or Google
      // always report zero, so there is nothing to compare against.
      counter: 0,
    },
  })
  return result.verified ? user : null
}
