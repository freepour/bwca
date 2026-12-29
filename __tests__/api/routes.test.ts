/** @jest-environment node */
import crypto from 'crypto'
import { NextRequest } from 'next/server'
import { createSessionToken, SESSION_COOKIE } from '@/lib/session'
import { getUsers } from '@/lib/auth'
import { DELETE as deleteRoute } from '@/app/api/delete/route'
import { PUT as updateRoute } from '@/app/api/update-photo/route'
import { POST as signRoute } from '@/app/api/upload-signature/route'
import { POST as loginRoute } from '@/app/api/login/route'
import { GET as sessionRoute } from '@/app/api/session/route'
import { POST as logoutRoute } from '@/app/api/logout/route'

const mockDestroy = jest.fn()
const mockExplicit = jest.fn()
jest.mock('@/lib/cloudinary', () => ({
  cloudinary: { uploader: { destroy: (...a: unknown[]) => mockDestroy(...a), explicit: (...a: unknown[]) => mockExplicit(...a) } },
}))

const deadeye = getUsers()[0]
const loggedIn = { cookie: `${SESSION_COOKIE}=${createSessionToken(deadeye)}` }

function req(path: string, method: string, body?: unknown, headers: Record<string, string> = {}) {
  return new NextRequest(`http://localhost${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

beforeEach(() => {
  mockDestroy.mockReset().mockResolvedValue({ result: 'ok' })
  mockExplicit.mockReset().mockResolvedValue({})
  jest.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => jest.restoreAllMocks())

describe('without a login', () => {
  it.each([
    ['delete', () => deleteRoute(req('/api/delete', 'DELETE', { photoId: 'bwca/x' }))],
    ['update-photo', () => updateRoute(req('/api/update-photo', 'PUT', { photoId: 'bwca/x', newDateTime: '2025-09-01T10:00:00Z' }))],
    ['upload-signature', () => signRoute(req('/api/upload-signature', 'POST', { folder: 'anything' }))],
  ])('%s refuses with 401 and never touches Cloudinary', async (_, call) => {
    const res = await call()
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ success: false, error: 'Please log in again.' })
    expect(mockDestroy).not.toHaveBeenCalled()
    expect(mockExplicit).not.toHaveBeenCalled()
  })

  it('refuses a forged cookie', async () => {
    const forged = { cookie: `${SESSION_COOKIE}=${Buffer.from('{"u":"deadeye","iat":1}').toString('base64url')}.bogus` }
    const res = await deleteRoute(req('/api/delete', 'DELETE', { photoId: 'bwca/x' }, forged))
    expect(res.status).toBe(401)
  })
})

describe('when logged in', () => {
  it('deletes a gallery photo', async () => {
    const res = await deleteRoute(req('/api/delete', 'DELETE', { photoId: 'bwca/abc' }, loggedIn))
    expect(res.status).toBe(200)
    expect(mockDestroy).toHaveBeenCalledWith('bwca/abc')
  })

  it('refuses to delete anything outside the gallery folder', async () => {
    const res = await deleteRoute(req('/api/delete', 'DELETE', { photoId: 'some-other-asset' }, loggedIn))
    expect(res.status).toBe(400)
    expect(mockDestroy).not.toHaveBeenCalled()
  })

  it('updates a photo date', async () => {
    const res = await updateRoute(req('/api/update-photo', 'PUT', { photoId: 'bwca/abc', newDateTime: '2025-09-01T10:00:00Z', uploadedBy: 'Deadeye' }, loggedIn))
    expect(res.status).toBe(200)
    expect(mockExplicit).toHaveBeenCalledWith('bwca/abc', { type: 'upload', context: 'photo_date=2025-09-01T10:00:00.000Z|uploaded_by=Deadeye' })
  })

  it('refuses a date or uploader that could inject extra context', async () => {
    for (const body of [
      { photoId: 'bwca/abc', newDateTime: 'x|uploaded_by=Whitey' },
      { photoId: 'bwca/abc', newDateTime: '2025-09-01T10:00:00Z', uploadedBy: 'Deadeye|evil=1' },
    ]) {
      const res = await updateRoute(req('/api/update-photo', 'PUT', body, loggedIn))
      expect(res.status).toBe(400)
    }
    expect(mockExplicit).not.toHaveBeenCalled()
  })

  it('signs an upload with the folder and uploader the server chooses', async () => {
    const res = await signRoute(req('/api/upload-signature', 'POST', {
      photoDate: '2025-09-01T10:00:00Z', convertToJpg: true,
      // Ignored: the browser doesn't get to pick these any more
      folder: 'elsewhere', context: 'uploaded_by=Whitey',
    }, loggedIn))
    const { signature, params } = await res.json()

    expect(params.folder).toBe('bwca')
    expect(params.context).toBe('photo_date=2025-09-01T10:00:00.000Z|uploaded_by=Deadeye')
    expect(params.format).toBe('jpg')
    expect(params.quality).toBe('auto')
    expect(Math.abs(Number(params.timestamp) - Date.now() / 1000)).toBeLessThan(5)

    // It's a valid Cloudinary signature over exactly those params
    const toSign = Object.keys(params).sort().map(k => `${k}=${params[k]}`).join('&')
    expect(signature).toBe(crypto.createHash('sha1').update(toSign + 'secret').digest('hex'))
  })
})

describe('login, session and logout', () => {
  it('sets an HttpOnly session cookie on a correct password', async () => {
    const res = await loginRoute(req('/api/login', 'POST', { username: 'deadeye', password: process.env.TRIP_PASSWORD }))
    expect(res.status).toBe(200)
    const cookie = res.cookies.get(SESSION_COOKIE)
    expect(cookie?.value).toBeTruthy()
    expect(cookie?.httpOnly).toBe(true)
    expect(cookie?.sameSite).toBe('lax')

    // ...and that cookie is accepted by the protected routes
    const del = await deleteRoute(req('/api/delete', 'DELETE', { photoId: 'bwca/abc' }, { cookie: `${SESSION_COOKIE}=${cookie!.value}` }))
    expect(del.status).toBe(200)
  })

  it('sets no cookie on a wrong password', async () => {
    const res = await loginRoute(req('/api/login', 'POST', { username: 'deadeye', password: 'nope' }))
    expect(res.status).toBe(401)
    expect(res.cookies.get(SESSION_COOKIE)).toBeUndefined()
  })

  it('reports who the cookie belongs to', async () => {
    expect(await (await sessionRoute(req('/api/session', 'GET', undefined, loggedIn))).json()).toEqual({ user: deadeye })
    expect(await (await sessionRoute(req('/api/session', 'GET'))).json()).toEqual({ user: null })
  })

  it('clears the cookie on logout', async () => {
    const res = await logoutRoute()
    expect(res.cookies.get(SESSION_COOKIE)?.value).toBe('')
  })
})
