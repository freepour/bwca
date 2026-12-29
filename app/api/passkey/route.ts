import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser, notLoggedIn } from '@/lib/session'
import { deletePasskeysFor, listPasskeys } from '@/lib/passkey-store'

export const dynamic = 'force-dynamic'

// How many passkeys the logged-in person has.
export async function GET(request: NextRequest) {
  const user = getSessionUser(request)
  if (!user) return notLoggedIn()
  try {
    const count = (await listPasskeys()).filter(p => p.username === user.username).length
    return NextResponse.json({ success: true, count }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Passkey list error:', error)
    return NextResponse.json({ success: false, error: 'Could not load passkeys' }, { status: 500 })
  }
}

// Remove the logged-in person's passkeys (a lost phone, say). Only their own.
export async function DELETE(request: NextRequest) {
  const user = getSessionUser(request)
  if (!user) return notLoggedIn()
  try {
    const removed = await deletePasskeysFor(user.username)
    return NextResponse.json({ success: true, removed })
  } catch (error) {
    console.error('Passkey delete error:', error)
    return NextResponse.json({ success: false, error: 'Could not remove passkeys' }, { status: 500 })
  }
}
