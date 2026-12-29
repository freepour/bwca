/** @jest-environment node */
import { deletePasskeysFor, listPasskeys, savePasskey } from '@/lib/passkey-store'

const mockUpload = jest.fn()
const mockDestroy = jest.fn()
const mockResources = jest.fn()
jest.mock('@/lib/cloudinary', () => ({
  cloudinary: {
    uploader: { upload: (...a: unknown[]) => mockUpload(...a), destroy: (...a: unknown[]) => mockDestroy(...a) },
    api: { resources: (...a: unknown[]) => mockResources(...a) },
  },
}))

const passkey = {
  id: 'cred-id_1',
  username: 'katie',
  publicKey: 'cHVibGljLWtleQ',
  transports: ['internal', 'hybrid'],
  createdAt: '2027-01-10T00:00:00.000Z',
}

describe('Passkey storage in Cloudinary', () => {
  const saved = { ...process.env }
  beforeEach(() => {
    process.env.TRIP_FOLDER = 'south-hemi-summer'
    mockUpload.mockReset().mockResolvedValue({})
    mockDestroy.mockReset().mockResolvedValue({ result: 'ok' })
    mockResources.mockReset()
  })
  afterEach(() => {
    process.env = { ...saved }
  })

  it('keeps passkeys beside the gallery folder, never inside it', async () => {
    await savePasskey(passkey)
    const [, options] = mockUpload.mock.calls[0]
    expect(options.public_id).toMatch(/^south-hemi-summer-passkeys\/[0-9a-f]{64}$/)
    expect(options.public_id.startsWith('south-hemi-summer/')).toBe(false)
    expect(options.context).toEqual({
      cid: 'cred-id_1', user: 'katie', key: 'cHVibGljLWtleQ',
      created: '2027-01-10T00:00:00.000Z', transports: 'internal,hybrid',
    })
  })

  it('reads back what it saved, across pages, skipping anything malformed', async () => {
    const asResource = (p: typeof passkey) => ({
      context: { custom: { cid: p.id, user: p.username, key: p.publicKey, created: p.createdAt, transports: 'internal,hybrid' } },
    })
    mockResources
      .mockResolvedValueOnce({ resources: [asResource(passkey), { context: { custom: { user: 'x' } } }], next_cursor: 'more' })
      .mockResolvedValueOnce({ resources: [asResource({ ...passkey, id: 'second', username: 'matt' })] })

    expect(await listPasskeys()).toEqual([passkey, { ...passkey, id: 'second', username: 'matt' }])
    expect(mockResources.mock.calls[0][0].prefix).toBe('south-hemi-summer-passkeys/')
    expect(mockResources.mock.calls[1][0].next_cursor).toBe('more')
  })

  it('removes only the named person\'s passkeys', async () => {
    mockResources.mockResolvedValue({
      resources: [
        { context: { custom: { cid: 'a', user: 'katie', key: 'k' } } },
        { context: { custom: { cid: 'b', user: 'matt', key: 'k' } } },
      ],
    })
    expect(await deletePasskeysFor('katie')).toBe(1)
    expect(mockDestroy).toHaveBeenCalledTimes(1)
  })

  it('falls back to memory when Cloudinary is not configured', async () => {
    delete process.env.CLOUDINARY_URL
    delete process.env.CLOUDINARY_CLOUD_NAME
    await savePasskey(passkey)
    expect(mockUpload).not.toHaveBeenCalled()
    expect(await listPasskeys()).toEqual([passkey])
    expect(await deletePasskeysFor('katie')).toBe(1)
    expect(await listPasskeys()).toEqual([])
  })
})
