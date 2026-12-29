import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser, notLoggedIn } from '@/lib/session'
import { registrationOptions } from '@/lib/passkeys'

// Start adding a passkey. You must already be logged in: the password is
// what proves you belong, the passkey just remembers it.
export async function POST(request: NextRequest) {
  const user = getSessionUser(request)
  if (!user) return notLoggedIn()
  try {
    return await registrationOptions(request, user)
  } catch (error) {
    console.error('Passkey registration options error:', error)
    return NextResponse.json({ success: false, error: 'Could not start adding a passkey' }, { status: 500 })
  }
}
