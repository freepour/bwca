// The trip's icon: what shows on an iPhone home screen, in the browser tab
// and in the app switcher. Drawn from TRIP_ICON and TRIP_COLOR (lib/trip.ts)
// so a new trip needs two settings, not a designer.
import { createElement } from 'react'
import { ImageResponse } from 'next/og'
import { ICON_SHAPES } from '@/lib/trip-icon-shapes'
import { TRIP_COLOR, TRIP_ICON } from '@/lib/trip'

function darken(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16)
  const channel = (shift: number) => Math.round(((n >> shift) & 255) * (1 - amount))
  return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`
}

export function tripIcon(size: number): ImageResponse {
  const shape = ICON_SHAPES[TRIP_ICON] ?? ICON_SHAPES.camera
  const drawing = Math.round(size * 0.58)

  return new ImageResponse(
    (
      // Full-bleed square: iOS and Android round the corners themselves.
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: `linear-gradient(160deg, ${TRIP_COLOR}, ${darken(TRIP_COLOR, 0.3)})`,
        }}
      >
        <svg
          width={drawing}
          height={drawing}
          viewBox="0 0 24 24"
          fill="none"
          stroke="white"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {shape.map(([tag, attrs], i) => createElement(tag, { key: i, ...attrs }))}
        </svg>
      </div>
    ),
    { width: size, height: size }
  )
}
