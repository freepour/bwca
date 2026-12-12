import { downloadPhoto, getDownloadInfo, prefetchPhoto } from '@/lib/download'

const photo = {
  url: 'https://res.cloudinary.com/test/image/upload/v123/bwca/abc123.jpg?v=123',
  title: 'IMG_4821',
}

describe('getDownloadInfo', () => {
  it('builds a filename from the title and the URL extension', () => {
    expect(getDownloadInfo(photo).filename).toBe('IMG_4821.jpg')
  })

  it('does not double the extension when the title already has one', () => {
    expect(getDownloadInfo({ ...photo, title: 'sunset.jpg' }).filename).toBe('sunset.jpg')
  })

  it('strips folders and unsafe characters from the title', () => {
    expect(getDownloadInfo({ ...photo, title: 'bwca/Day 3: portage!' }).filename).toBe('Day_3_portage.jpg')
  })

  it('names the file after when the photo was taken, in local time', () => {
    // Tests run in America/Chicago: 19:32:05Z is 14:32:05 CDT
    const info = getDownloadInfo({ ...photo, title: 'bwca/gj1cgzg1culisijqtfa8', uploadedAt: '2025-09-01T19:32:05.000Z' })
    expect(info.filename).toBe('BWCA_2025-09-01_14-32-05.jpg')
    expect(info.attachmentUrl).toContain('/upload/fl_attachment:BWCA_2025-09-01_14-32-05/')
  })

  it('uses the title when the date is missing or invalid', () => {
    expect(getDownloadInfo({ ...photo, uploadedAt: 'not a date' }).filename).toBe('IMG_4821.jpg')
  })

  it('falls back to a generic name when the title is empty', () => {
    expect(getDownloadInfo({ ...photo, title: '' }).filename).toBe('bwca-photo.jpg')
  })

  it('fetches the original image unchanged', () => {
    expect(getDownloadInfo(photo).fetchUrl).toBe(photo.url)
  })

  it('builds a Cloudinary attachment URL as the fallback', () => {
    expect(getDownloadInfo(photo).attachmentUrl).toBe(
      'https://res.cloudinary.com/test/image/upload/fl_attachment:IMG_4821/v123/bwca/abc123.jpg?v=123'
    )
  })

  it('converts HEIC photos to JPEG so they open everywhere', () => {
    const info = getDownloadInfo({
      url: 'https://res.cloudinary.com/test/image/upload/v123/bwca/abc.heic',
      title: 'IMG_1',
    })
    expect(info.filename).toBe('IMG_1.jpg')
    expect(info.fetchUrl).toBe('https://res.cloudinary.com/test/image/upload/f_jpg/v123/bwca/abc.heic')
    expect(info.attachmentUrl).toBe(
      'https://res.cloudinary.com/test/image/upload/f_jpg,fl_attachment:IMG_1/v123/bwca/abc.heic'
    )
  })
})

describe('downloadPhoto', () => {
  const originalFetch = global.fetch
  let clickedAnchors: HTMLAnchorElement[]

  beforeEach(() => {
    clickedAnchors = []
    jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clickedAnchors.push(this)
    })
    URL.createObjectURL = jest.fn(() => 'blob:fake-url')
    URL.revokeObjectURL = jest.fn()
  })

  afterEach(() => {
    global.fetch = originalFetch
    jest.restoreAllMocks()
  })

  it('fetches the image and saves it via a blob link with the right filename', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      blob: () => Promise.resolve(new Blob(['x'], { type: 'image/jpeg' })),
    }) as jest.Mock

    await downloadPhoto(photo)

    expect(global.fetch).toHaveBeenCalledWith(photo.url, { mode: 'cors' })
    expect(clickedAnchors).toHaveLength(1)
    expect(clickedAnchors[0].href).toBe('blob:fake-url')
    expect(clickedAnchors[0].download).toBe('IMG_4821.jpg')
  })

  it('falls back to the Cloudinary attachment URL when fetching fails', async () => {
    global.fetch = jest.fn().mockRejectedValue(new TypeError('Failed to fetch')) as jest.Mock
    jest.spyOn(console, 'warn').mockImplementation(() => {})

    await downloadPhoto(photo)

    expect(clickedAnchors).toHaveLength(1)
    expect(clickedAnchors[0].href).toBe(getDownloadInfo(photo).attachmentUrl)
    expect(URL.createObjectURL).not.toHaveBeenCalled()
  })

  it('reports an error instead of navigating away when Cloudinary returns an error status', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 404 }) as jest.Mock

    await expect(downloadPhoto(photo)).rejects.toThrow('HTTP 404')
    expect(clickedAnchors).toHaveLength(0)
  })
})

describe('on an iPhone', () => {
  const originalFetch = global.fetch
  let clickedAnchors: HTMLAnchorElement[]
  let share: jest.Mock
  let n = 0
  // Fresh URL per test so the prefetch cache can't leak between tests.
  const iphonePhoto = () => ({ url: `https://res.cloudinary.com/test/image/upload/v1/bwca/p${++n}.jpg`, title: 'IMG_7001' })

  beforeEach(() => {
    clickedAnchors = []
    jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clickedAnchors.push(this)
    })
    jest.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
    )
    share = jest.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'share', { value: share, configurable: true })
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true })
    URL.createObjectURL = jest.fn(() => 'blob:fake-url')
    URL.revokeObjectURL = jest.fn()
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      blob: () => Promise.resolve(new Blob(['x'], { type: 'image/jpeg' })),
    }) as jest.Mock
  })

  afterEach(() => {
    global.fetch = originalFetch
    delete (navigator as any).share
    delete (navigator as any).canShare
    jest.restoreAllMocks()
  })

  it('opens the share sheet with the photo so it can be saved to Photos', async () => {
    await downloadPhoto(iphonePhoto())

    expect(share).toHaveBeenCalledTimes(1)
    const file = share.mock.calls[0][0].files[0] as File
    expect(file.name).toBe('IMG_7001.jpg')
    expect(file.type).toBe('image/jpeg')
    expect(clickedAnchors).toHaveLength(0)
  })

  it('fetches when the photo is opened, and reuses that on tap', async () => {
    const p = iphonePhoto()
    prefetchPhoto(p)
    expect(global.fetch).toHaveBeenCalledTimes(1)

    await downloadPhoto(p)

    expect(global.fetch).toHaveBeenCalledTimes(1)
    expect(share).toHaveBeenCalledTimes(1)
  })

  it('retries for real if the prefetch failed', async () => {
    const p = iphonePhoto()
    ;(global.fetch as jest.Mock).mockRejectedValueOnce(new TypeError('offline'))
    prefetchPhoto(p)
    await new Promise(r => setTimeout(r, 0))

    await downloadPhoto(p)

    expect(global.fetch).toHaveBeenCalledTimes(2)
    expect(share).toHaveBeenCalledTimes(1)
  })

  it('falls back to a normal download if iOS refuses the share sheet', async () => {
    share.mockRejectedValue(new DOMException('too late', 'NotAllowedError'))

    await downloadPhoto(iphonePhoto())

    expect(clickedAnchors).toHaveLength(1)
    expect(clickedAnchors[0].download).toBe('IMG_7001.jpg')
  })

  it('does nothing more if he closes the share sheet', async () => {
    share.mockRejectedValue(new DOMException('cancelled', 'AbortError'))

    await downloadPhoto(iphonePhoto())

    expect(clickedAnchors).toHaveLength(0)
  })
})

describe('prefetchPhoto off iOS', () => {
  it('does not spend data fetching anything', () => {
    const originalFetch = global.fetch
    global.fetch = jest.fn() as jest.Mock
    prefetchPhoto({ url: 'https://res.cloudinary.com/test/image/upload/v1/bwca/desk.jpg', title: 'x' })
    expect(global.fetch).not.toHaveBeenCalled()
    global.fetch = originalFetch
  })
})
