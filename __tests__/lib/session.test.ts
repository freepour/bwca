/** @jest-environment node */
import { createSessionToken, verifySessionToken } from '@/lib/session'
import { getUsers } from '@/lib/auth'

const deadeye = getUsers()[0]

describe('session tokens', () => {
  it('round-trips a user', () => {
    expect(verifySessionToken(createSessionToken(deadeye))).toEqual(deadeye)
  })

  it('rejects a missing or malformed token', () => {
    expect(verifySessionToken(undefined)).toBeNull()
    expect(verifySessionToken('')).toBeNull()
    expect(verifySessionToken('nodot')).toBeNull()
    expect(verifySessionToken('a.b.c')).toBeNull()
  })

  it('rejects a token whose user was swapped', () => {
    const [, signature] = createSessionToken(deadeye).split('.')
    const forged = Buffer.from(JSON.stringify({ u: 'whitey', iat: Math.floor(Date.now() / 1000) })).toString('base64url')
    expect(verifySessionToken(`${forged}.${signature}`)).toBeNull()
  })

  it('rejects a token signed with a different password', () => {
    const original = process.env.TRIP_PASSWORD
    const token = createSessionToken(deadeye)
    process.env.TRIP_PASSWORD = 'a-new-password'
    try {
      expect(verifySessionToken(token)).toBeNull()
    } finally {
      process.env.TRIP_PASSWORD = original
    }
  })

  it('expires after a year', () => {
    const issued = Date.UTC(2025, 0, 1)
    const token = createSessionToken(deadeye, issued)
    expect(verifySessionToken(token, issued + 364 * 86400_000)).toEqual(deadeye)
    expect(verifySessionToken(token, issued + 366 * 86400_000)).toBeNull()
  })

  it('rejects a validly signed token for a user that no longer exists', () => {
    expect(verifySessionToken(createSessionToken({ id: '9', username: 'stranger', displayName: 'Stranger' }))).toBeNull()
  })
})
