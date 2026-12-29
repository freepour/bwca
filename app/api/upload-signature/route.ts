import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { getSessionUser, notLoggedIn } from '@/lib/session'
import { getTripFolder } from '@/lib/trip'

// Sign a direct-to-Cloudinary upload for a logged-in user.
//
// The server decides what gets signed: always this trip's folder, the uploader
// from the session (not whatever the browser claims), and a validated date.
// The browser must send Cloudinary exactly these values, so we return them.
export async function POST(request: NextRequest) {
  try {
    const user = getSessionUser(request)
    if (!user) {
      return notLoggedIn()
    }

    const { photoDate, convertToJpg } = await request.json()

    // Extract credentials
    let apiSecret: string

    if (process.env.CLOUDINARY_URL) {
      const url = process.env.CLOUDINARY_URL
      const match = url.match(/cloudinary:\/\/(\d+):([^@]+)@(.+)/)
      if (match) {
        apiSecret = match[2]
      } else {
        throw new Error('Invalid CLOUDINARY_URL format')
      }
    } else {
      apiSecret = process.env.CLOUDINARY_API_SECRET || ''
    }

    if (!apiSecret) {
      throw new Error('Missing Cloudinary API secret')
    }

    // "|" and "=" separate context entries, so only accept a real date.
    // displayName comes from our own fixed user list.
    const contextParts = []
    const parsedDate = typeof photoDate === 'string' ? new Date(photoDate) : null
    if (parsedDate && !isNaN(parsedDate.getTime())) {
      contextParts.push(`photo_date=${parsedDate.toISOString()}`)
    }
    contextParts.push(`uploaded_by=${user.displayName}`)

    const params: Record<string, string> = {
      timestamp: Math.round(Date.now() / 1000).toString(),
      folder: getTripFolder(),
      context: contextParts.join('|'),
    }

    // HEIC photos are converted to JPEG on upload
    if (convertToJpg) {
      params.format = 'jpg'
      params.quality = 'auto'
    }

    // Create the string to sign (sorted parameters)
    const sortedParams = Object.keys(params)
      .sort()
      .map(key => `${key}=${params[key]}`)
      .join('&')

    const signature = crypto
      .createHash('sha1')
      .update(sortedParams + apiSecret)
      .digest('hex')

    return NextResponse.json({
      success: true,
      signature,
      params,
    })
  } catch (error) {
    console.error('Signature generation error:', error)
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    return NextResponse.json({ error: errorMessage }, { status: 500 })
  }
}
