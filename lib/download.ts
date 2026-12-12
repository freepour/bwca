// Photo download helpers.
//
// Photos live on res.cloudinary.com, a different origin from the app, so a
// plain <a href={url} download> is ignored by browsers: they just open the
// image. Instead we fetch the bytes (Cloudinary serves CORS headers), hand the
// browser a same-origin blob URL, and fall back to Cloudinary's fl_attachment
// flag, which makes the CDN send Content-Disposition: attachment.

interface DownloadablePhoto {
  url: string
  title: string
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
  return cleaned || 'bwca-photo'
}

function addTransformation(url: string, transformation: string): string {
  return url.includes('/upload/')
    ? url.replace('/upload/', `/upload/${transformation}/`)
    : url
}

export function getDownloadInfo(photo: DownloadablePhoto) {
  const ext = getExtension(photo.url)
  const baseName = getBaseName(photo.title)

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

export async function downloadPhoto(photo: DownloadablePhoto): Promise<void> {
  const { filename, fetchUrl, attachmentUrl } = getDownloadInfo(photo)

  let response: Response
  try {
    response = await fetch(fetchUrl, { mode: 'cors' })
  } catch (error) {
    // The browser wouldn't let us read the bytes (an extension blocking the
    // request, a flaky connection). Let Cloudinary send the file as an
    // attachment instead: following a link to an attachment response
    // downloads it without leaving the page.
    console.warn('Direct download failed, falling back to Cloudinary attachment:', error)
    clickLink(attachmentUrl)
    return
  }

  // Cloudinary answered with an error. The attachment URL points at the same
  // asset, so it would fail too, and would navigate away from the gallery to
  // an error page. Let the caller report it instead.
  if (!response.ok) {
    throw new Error(`Photo download failed: HTTP ${response.status}`)
  }
  const blob = await response.blob()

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
