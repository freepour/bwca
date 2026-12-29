import type { MetadataRoute } from 'next'
import { TRIP_COLOR, TRIP_NAME, TRIP_SHORT_NAME } from '@/lib/trip'

// Makes the site installable: "Add to Home Screen" gives an app with its own
// icon and no browser bars.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: TRIP_NAME,
    short_name: TRIP_SHORT_NAME,
    description: `Photos from ${TRIP_NAME}`,
    start_url: '/',
    display: 'standalone',
    background_color: '#eff6ff',
    theme_color: TRIP_COLOR,
    icons: [
      { src: '/icons/192', sizes: '192x192', type: 'image/png' },
      { src: '/icons/512', sizes: '512x512', type: 'image/png' },
    ],
  }
}
