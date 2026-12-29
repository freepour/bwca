// Photo download helpers.
//
// Photos live on res.cloudinary.com, a different origin from the app, so a
// plain <a href={url} download> is ignored by browsers: they just open the
// image. Instead we fetch the bytes (Cloudinary serves CORS headers), hand the
// browser a same-origin blob URL, and fall back to Cloudinary's fl_attachment
// flag, which makes the CDN send Content-Disposition: attachment.

import { TRIP_FILE_PREFIX } from '@/lib/trip'

interface DownloadablePhoto {
  url: string
  title: string
  uploadedAt?: string
}

const BROWSER_UNFRIENDLY = new Set(['heic', 'heif'])

function getExtension(url: string): string {
  try {
    const path = new URL(url).pathname
    const match = path.match(/\.([a-z0-9]+)$/i)
    return match ? match[1].toLowerCase() : 'jpg'
  } catch {
    return 'jpg'
  }
}

// Safe base name (no extension) for both the saved file and Cloudinary's
// fl_attachment parameter, which only tolerates plain characters.
function getBaseName(title: string): string {
  const last = title.split('/').pop() || ''
  const withoutExt = last.replace(/\.[a-z0-9]+$/i, '')
  const cleaned = withoutExt.replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '')
  return cleaned || `${TRIP_FILE_PREFIX.toLowerCase()}-photo`
}

// Name downloads after when the photo was taken: BWCA_2025-09-01_14-32-05.
// Titles are usually Cloudinary's random IDs (its photo list doesn't include
// original filenames), and dates also sort a downloads folder in trip order.
function getDateName(uploadedAt: string | undefined): string | null {
  if (!uploadedAt) return null
  const d = new Date(uploadedAt)
  if (isNaN(d.getTime())) return null
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${TRIP_FILE_PREFIX}_${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`
}

function addTransformation(url: string, transformation: string): string {
  return url.includes('/upload/')
    ? url.replace('/upload/', `/upload/${transformation}/`)
    : url
}

export function getDownloadInfo(photo: DownloadablePhoto) {
  const ext = getExtension(photo.url)
  const baseName = getDateName(photo.uploadedAt) ?? getBaseName(photo.title)

  // Anything uploaded as HEIC would download as a file Windows and most
  // non-Apple apps can't open, so ask Cloudinary for a JPEG instead.
  const needsJpeg = BROWSER_UNFRIENDLY.has(ext)
  const formatPrefix = needsJpeg ? 'f_jpg,' : ''

  return {
    filename: `${baseName}.${needsJpeg ? 'jpg' : ext}`,
    fetchUrl: needsJpeg ? addTransformation(photo.url, 'f_jpg') : photo.url,
    attachmentUrl: addTransformation(photo.url, `${formatPrefix}fl_attachment:${baseName}`),
  }
}

class HttpError extends Error {}

// iPhone/iPad: a downloaded file lands in the Files app, where photos go to be
// forgotten. The share sheet offers "Save Image", which puts it in Photos.
function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

function clickLink(href: string, filename?: string) {
  const a = document.createElement('a')
  a.href = href
  if (filename) a.download = filename
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
}

function saveBlob(blob: Blob, filename: string) {
  const objectUrl = URL.createObjectURL(blob)
  clickLink(objectUrl, filename)
  // Give the browser a moment to start the download before freeing the blob.
  setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000)
}

async function fetchBlob(url: string): Promise<Blob> {
  const response = await fetch(url, { mode: 'cors' })
  if (!response.ok) throw new HttpError(`Photo download failed: HTTP ${response.status}`)
  return response.blob()
}

// iOS only lets a page open the share sheet shortly after a tap. A full-size
// photo over a cell connection can take longer than that to arrive, and then
// iOS refuses the share sheet. So on iOS we start fetching as soon as a photo
// is opened in the viewer; by the time he taps Download the file is ready.
const prefetched = new Map<string, Promise<Blob>>()
const MAX_PREFETCHED = 3

export function prefetchPhoto(photo: DownloadablePhoto): void {
  if (!isIOS()) return
  const { fetchUrl } = getDownloadInfo(photo)
  if (prefetched.has(fetchUrl)) return

  const pending = fetchBlob(fetchUrl)
  // A failed prefetch shouldn't stick: the tap will try again for real.
  pending.catch(() => prefetched.delete(fetchUrl))
  prefetched.set(fetchUrl, pending)

  while (prefetched.size > MAX_PREFETCHED) {
    prefetched.delete(prefetched.keys().next().value as string)
  }
}

export async function downloadPhoto(photo: DownloadablePhoto): Promise<void> {
  const { filename, fetchUrl, attachmentUrl } = getDownloadInfo(photo)

  let blob: Blob
  try {
    blob = await (prefetched.get(fetchUrl) ?? fetchBlob(fetchUrl))
  } catch (error) {
    // Cloudinary answered with an error. The attachment URL points at the
    // same asset, so it would fail too, and would navigate away from the
    // gallery to an error page. Let the caller report it instead.
    if (error instanceof HttpError) throw error

    // The browser wouldn't let us read the bytes (an extension blocking the
    // request, a flaky connection). Let Cloudinary send the file as an
    // attachment instead: following a link to an attachment response
    // downloads it without leaving the page.
    console.warn('Direct download failed, falling back to Cloudinary attachment:', error)
    clickLink(attachmentUrl)
    return
  }

  if (isIOS() && typeof navigator.share === 'function') {
    const file = new File([blob], filename, { type: blob.type || 'image/jpeg' })
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] })
        return
      } catch (error) {
        // User closed the share sheet: that's a choice, not a failure.
        if (error instanceof DOMException && error.name === 'AbortError') return
        // Anything else (e.g. Safari deciding the tap was too long ago):
        // fall through to a normal download.
      }
    }
  }

  saveBlob(blob, filename)
}
