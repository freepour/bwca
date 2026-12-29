/** @jest-environment node */
import { NextRequest } from 'next/server'
import { createSessionToken, SESSION_COOKIE } from '@/lib/session'
import { getUsers } from '@/lib/auth'
import { GET as countRoute, DELETE as removeRoute } from '@/app/api/passkey/route'
import { POST as registerOptions } from '@/app/api/passkey/register/options/route'
import { POST as registerVerify } from '@/app/api/passkey/register/verify/route'
import { POST as loginOptions } from '@/app/api/passkey/login/options/route'
import { POST as loginVerify } from '@/app/api/passkey/login/verify/route'

// No Cloudinary: passkeys are held in memory. The full ceremony needs a real
// authenticator and is exercised in a browser, not here.
beforeAll(() => {
  delete process.env.CLOUDINARY_URL
  delete process.env.CLOUDINARY_CLOUD_NAME
})
beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}))
afterEach(() => jest.restoreAllMocks())

const loggedIn = { cookie: `${SESSION_COOKIE}=${createSessionToken(getUsers()[0])}` }

function req(path: string, method: string, body?: unknown, headers: Record<string, string> = {}) {
  return new NextRequest(`http://localhost${path}`, {
    method,
    headers: { 'content-type': 'application/json', host: 'www.example.com', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

describe('Passkey routes', () => {
  it.each([
    ['count', () => countRoute(req('/api/passkey', 'GET'))],
    ['remove', () => removeRoute(req('/api/passkey', 'DELETE'))],
    ['register options', () => registerOptions(req('/api/passkey/register/options', 'POST'))],
    ['register verify', () => registerVerify(req('/api/passkey/register/verify', 'POST', {}))],
  ])('%s needs a login', async (_name, call) => {
    expect((await call()).status).toBe(401)
  })

  it('offers registration for the logged-in person on the bare domain', async () => {
    const res = await registerOptions(req('/api/passkey/register/options', 'POST', undefined, loggedIn))
    const { options } = await res.json()
    expect(options.rp.id).toBe('example.com')
    expect(options.user.name).toBe('Deadeye')
    expect(options.authenticatorSelection.residentKey).toBe('required')
    expect(res.headers.get('set-cookie')).toMatch(/passkey_challenge=register\./)
  })

  it('reveals nobody in login options', async () => {
    const res = await loginOptions(req('/api/passkey/login/options', 'POST'))
    const { options } = await res.json()
    expect(options.allowCredentials ?? []).toEqual([])
    expect(options.rpId).toBe('example.com')
  })

  it('ignores X-Forwarded-Host when deciding which site this is', async () => {
    const res = await loginOptions(req('/api/passkey/login/options', 'POST', undefined, { 'x-forwarded-host': 'evil.example' }))
    expect((await res.json()).options.rpId).toBe('example.com')
  })

  it('rejects a login with no challenge, an unknown passkey, or a forged challenge', async () => {
    const start = await loginOptions(req('/api/passkey/login/options', 'POST'))
    const cookie = start.headers.get('set-cookie')!.split(';')[0]

    const attempts: Record<string, string>[] = [{}, { cookie }, { cookie: cookie.replace(/.$/, 'x') }]
    for (const headers of attempts) {
      const res = await loginVerify(req('/api/passkey/login/verify', 'POST', { id: 'nobody' }, headers))
      expect(res.status).toBe(401)
      expect(res.headers.get('set-cookie') || '').not.toContain(SESSION_COOKIE)
    }
  })

  it('will not accept a login challenge for adding a passkey', async () => {
    const start = await loginOptions(req('/api/passkey/login/options', 'POST'))
    const challenge = start.headers.get('set-cookie')!.split(';')[0]
    const res = await registerVerify(req('/api/passkey/register/verify', 'POST', { id: 'x' }, { cookie: `${loggedIn.cookie}; ${challenge}` }))
    expect(res.status).toBe(400)
  })
})
