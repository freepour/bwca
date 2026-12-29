import { tripIcon } from '@/lib/trip-icon'

// iPhone "Add to Home Screen" icon
export const size = { width: 180, height: 180 }
export const contentType = 'image/png'

export default function AppleIcon() {
  return tripIcon(180)
}
