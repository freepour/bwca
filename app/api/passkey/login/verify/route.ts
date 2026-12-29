import { NextRequest, NextResponse } from 'next/server'
import { setSessionCookie } from '@/lib/session'
import { clearChallenge, finishLogin } from '@/lib/passkeys'

// Finish a passkey login: same result as /api/login, a session cookie.
export async function POST(request: NextRequest) {
  let user = null
  try {
    user = await finishLogin(request, await request.json())
  } catch (error) {
    console.error('Passkey login error:', error)
  }
  const response = user
    ? NextResponse.json({ success: true, user })
    : NextResponse.json({ success: false, error: 'That passkey was not accepted' }, { status: 401 })
  if (user) setSessionCookie(response, user)
  clearChallenge(response)
  return response
}
