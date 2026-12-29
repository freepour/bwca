import { tripIcon } from '@/lib/trip-icon'

// Browser tab icon
export const size = { width: 64, height: 64 }
export const contentType = 'image/png'

export default function Icon() {
  return tripIcon(64)
}
