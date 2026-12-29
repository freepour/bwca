import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser, notLoggedIn } from '@/lib/session'
import { clearChallenge, finishRegistration } from '@/lib/passkeys'

export async function POST(request: NextRequest) {
  const user = getSessionUser(request)
  if (!user) return notLoggedIn()

  let saved = false
  try {
    saved = await finishRegistration(request, user, await request.json())
  } catch (error) {
    console.error('Passkey registration error:', error)
  }
  const response = saved
    ? NextResponse.json({ success: true })
    : NextResponse.json({ success: false, error: 'Could not add that passkey' }, { status: 400 })
  clearChallenge(response)
  return response
}
