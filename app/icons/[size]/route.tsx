import { tripIcon } from '@/lib/trip-icon'

// The sizes the web app manifest lists (app/manifest.ts)
const SIZES = ['192', '512']

export function generateStaticParams() {
  return SIZES.map(size => ({ size }))
}
export const dynamicParams = false

export function GET(_request: Request, { params }: { params: { size: string } }) {
  if (!SIZES.includes(params.size)) {
    return new Response('Not found', { status: 404 })
  }
  return tripIcon(Number(params.size))
}
