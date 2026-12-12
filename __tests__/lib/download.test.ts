import { downloadPhoto, getDownloadInfo } from '@/lib/download'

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
