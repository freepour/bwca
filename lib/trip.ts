// Everything that makes this deployment one particular trip.
//
// The same code serves any number of trips: each is its own Vercel project
// (and domain) pointed at this repo with different environment variables.
// With none of them set you get the original BWCA site, unchanged.
//
//   TRIP_NAME        Heading and browser tab.            "BWCA Adventure 2025"
//   TRIP_SHORT_NAME  Used in sentences and in the names   "BWCA"
//                    of downloaded photos.
//   TRIP_FOLDER      Cloudinary folder holding this       "bwca"
//                    trip's photos. Two trips sharing a
//                    Cloudinary account must differ here.
//   TRIP_USERS       Comma-separated names of who can     "Deadeye,Shackleton,Whitey,Scooter"
//                    log in. The username is the name,
//                    lowercased, without spaces.
//   TRIP_PASSWORD    The shared password. (BWCA_PASSWORD still works.)
//   TRIP_ICON        Home-screen icon: van, tent, camera,   "tent"
//                    mountain, sailboat or palm.
//   TRIP_COLOR       Icon background, as #rrggbb.           "#2563eb"

const DEFAULT_NAME = 'BWCA Adventure 2025'
const DEFAULT_SHORT_NAME = 'BWCA'
const DEFAULT_FOLDER = 'bwca'
const DEFAULT_USERS = 'Deadeye,Shackleton,Whitey,Scooter'

// Safe in the browser: next.config.js copies TRIP_NAME, TRIP_SHORT_NAME,
// TRIP_ICON and TRIP_COLOR into these NEXT_PUBLIC_ names at build time.
export const TRIP_NAME = process.env.NEXT_PUBLIC_TRIP_NAME || DEFAULT_NAME
export const TRIP_SHORT_NAME = process.env.NEXT_PUBLIC_TRIP_SHORT_NAME || DEFAULT_SHORT_NAME

export const TRIP_ICON = process.env.NEXT_PUBLIC_TRIP_ICON || 'tent'
// Anything that isn't a plain hex colour falls back to the site's blue.
export const TRIP_COLOR = /^#[0-9a-f]{6}$/i.test(process.env.NEXT_PUBLIC_TRIP_COLOR || '')
  ? (process.env.NEXT_PUBLIC_TRIP_COLOR as string)
  : '#2563eb'

// Prefix for downloaded files ("BWCA_2025-09-01_14-32-05.jpg"). Also goes in
// Cloudinary's fl_attachment parameter, which only tolerates plain characters.
export const TRIP_FILE_PREFIX =
  TRIP_SHORT_NAME.replace(/[^A-Za-z0-9-]+/g, '_').replace(/^_+|_+$/g, '') || 'trip'

// Server only from here down.

export function getTripFolder(): string {
  const folder = process.env.TRIP_FOLDER || DEFAULT_FOLDER
  // It ends up in a signed upload and in the "is this photo ours?" check, so
  // a typo here should fail loudly, not quietly widen what can be deleted.
  if (!/^[A-Za-z0-9_-]+$/.test(folder)) {
    throw new Error('TRIP_FOLDER may only contain letters, numbers, "-" and "_"')
  }
  return folder
}

// True for photos in this trip's folder: the only ones the API will touch.
export function isTripPhoto(photoId: unknown): photoId is string {
  return typeof photoId === 'string' && photoId.startsWith(`${getTripFolder()}/`)
}

export function getTripUserNames(): string[] {
  const names = (process.env.TRIP_USERS || DEFAULT_USERS)
    .split(',')
    // "|" and "=" separate entries in Cloudinary's context string, where the
    // uploader's name is stored.
    .map(name => name.replace(/[|=]/g, '').trim())
    .filter(Boolean)
  return Array.from(new Set(names))
}

export function getTripPassword(): string {
  const password = process.env.TRIP_PASSWORD || process.env.BWCA_PASSWORD
  if (!password) {
    throw new Error('TRIP_PASSWORD environment variable is required')
  }
  return password
}
