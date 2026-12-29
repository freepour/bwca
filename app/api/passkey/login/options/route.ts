import { NextRequest, NextResponse } from 'next/server'
import { loginOptions } from '@/lib/passkeys'

export async function POST(request: NextRequest) {
  try {
    return await loginOptions(request)
  } catch (error) {
    console.error('Passkey login options error:', error)
    return NextResponse.json({ success: false, error: 'Could not start passkey login' }, { status: 500 })
  }
}
