import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/session'

export const dynamic = 'force-dynamic'

// Who the session cookie says you are. The browser keeps a copy of the user
// in localStorage for an instant first paint; this is what it checks against.
export async function GET(request: NextRequest) {
  return NextResponse.json(
    { user: getSessionUser(request) },
    { headers: { 'Cache-Control': 'no-store' } }
  )
}
