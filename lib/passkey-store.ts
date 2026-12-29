// Where passkeys are kept.
//
// The app has no database, and a handful of passkeys doesn't justify adding
// one. Each passkey is a 1x1 image in Cloudinary whose context (the same
// key/value metadata photos use for their date and uploader) holds the
// credential. They live in "<trip folder>-passkeys/", beside the gallery
// folder rather than inside it, so they never show up as photos and the
// photo delete/edit routes can't reach them.
//
// What's stored is a public key: useless for logging in without the device
// that holds the private half. Reading it back needs the Cloudinary API
// secret; the placeholder image itself is the only thing publicly fetchable.
//
// Server only.
import crypto from 'crypto'
import { getTripFolder } from '@/lib/trip'

export interface StoredPasskey {
  // Credential id, base64url, as the browser reports it
  id: string
  username: string
  // COSE public key, base64url
  publicKey: string
  transports?: string[]
  createdAt: string
}

const PIXEL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='

function folder(): string {
  return `${getTripFolder()}-passkeys`
}

// Credential ids can be long and aren't ours to choose; a hash of one is
// always a safe, fixed-length Cloudinary name.
function publicIdFor(credentialId: string): string {
  return `${folder()}/${crypto.createHash('sha256').update(credentialId).digest('hex')}`
}

function hasCloudinary(): boolean {
  return Boolean(
    process.env.CLOUDINARY_URL ||
    (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET)
  )
}

// Without Cloudinary (local development, "demo mode") passkeys last as long
// as the server process does.
const globalStore = globalThis as typeof globalThis & { __passkeys?: Map<string, StoredPasskey> }
function memory(): Map<string, StoredPasskey> {
  return (globalStore.__passkeys ??= new Map())
}

async function getCloudinary() {
  return (await import('@/lib/cloudinary')).cloudinary
}

export async function listPasskeys(): Promise<StoredPasskey[]> {
  if (!hasCloudinary()) return Array.from(memory().values())

  const cloudinary = await getCloudinary()
  const passkeys: StoredPasskey[] = []
  let nextCursor: string | undefined
  do {
    const page: any = await cloudinary.api.resources({
      type: 'upload',
      prefix: `${folder()}/`,
      context: true,
      max_results: 500,
      ...(nextCursor ? { next_cursor: nextCursor } : {}),
    })
    for (const resource of page.resources || []) {
      const c = resource.context?.custom
      if (!c?.cid || !c?.user || !c?.key) continue
      passkeys.push({
        id: c.cid,
        username: c.user,
        publicKey: c.key,
        transports: c.transports ? String(c.transports).split(',') : undefined,
        createdAt: c.created || resource.created_at,
      })
    }
    nextCursor = page.next_cursor
  } while (nextCursor)
  return passkeys
}

export async function savePasskey(passkey: StoredPasskey): Promise<void> {
  if (!hasCloudinary()) {
    memory().set(passkey.id, passkey)
    return
  }

  const cloudinary = await getCloudinary()
  // Everything here is base64url, a plain username, or an ISO date: nothing
  // that contains Cloudinary's context separators, "|" and "=".
  const context: Record<string, string> = {
    cid: passkey.id,
    user: passkey.username,
    key: passkey.publicKey,
    created: passkey.createdAt,
  }
  if (passkey.transports?.length) {
    context.transports = passkey.transports.filter(t => /^[a-z-]+$/.test(t)).join(',')
  }
  await cloudinary.uploader.upload(PIXEL, {
    public_id: publicIdFor(passkey.id),
    overwrite: true,
    context,
  })
}

// Returns how many were removed.
export async function deletePasskeysFor(username: string): Promise<number> {
  const mine = (await listPasskeys()).filter(p => p.username === username)
  if (!hasCloudinary()) {
    mine.forEach(p => memory().delete(p.id))
    return mine.length
  }
  const cloudinary = await getCloudinary()
  for (const passkey of mine) {
    await cloudinary.uploader.destroy(publicIdFor(passkey.id), { invalidate: true })
  }
  return mine.length
}
