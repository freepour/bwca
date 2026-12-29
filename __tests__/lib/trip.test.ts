import { getUsers, authenticateUser } from '@/lib/auth'
import { getTripFolder, getTripPassword, getTripUserNames, isTripPhoto } from '@/lib/trip'

// Each trip is the same code with different environment variables.
describe('Trip configuration', () => {
  const saved = { ...process.env }
  afterEach(() => {
    process.env = { ...saved }
  })

  it('is the original BWCA trip when nothing is set', () => {
    expect(getTripFolder()).toBe('bwca')
    expect(getTripUserNames()).toEqual(['Deadeye', 'Shackleton', 'Whitey', 'Scooter'])
  })

  it('takes its folder, people and password from the environment', () => {
    process.env.TRIP_FOLDER = 'baja-2027'
    process.env.TRIP_USERS = ' Ana , Big Mike,Ana,, x|y=z '
    process.env.TRIP_PASSWORD = 'tacos'

    expect(getTripFolder()).toBe('baja-2027')
    expect(getUsers()).toEqual([
      { id: '1', username: 'ana', displayName: 'Ana' },
      { id: '2', username: 'bigmike', displayName: 'Big Mike' },
      { id: '3', username: 'xyz', displayName: 'xyz' },
    ])
    expect(authenticateUser('BigMike', 'tacos')?.displayName).toBe('Big Mike')
    expect(authenticateUser('deadeye', 'tacos')).toBeNull()
  })

  it('only counts photos in its own folder as its own', () => {
    process.env.TRIP_FOLDER = 'baja-2027'
    expect(isTripPhoto('baja-2027/abc')).toBe(true)
    expect(isTripPhoto('bwca/abc')).toBe(false)
    expect(isTripPhoto('baja-2027-other/abc')).toBe(false)
    expect(isTripPhoto(42)).toBe(false)
  })

  it('refuses a folder that could reach outside itself', () => {
    process.env.TRIP_FOLDER = 'bwca/../other'
    expect(() => getTripFolder()).toThrow()
    process.env.TRIP_FOLDER = ''
    expect(getTripFolder()).toBe('bwca')
  })

  it('still accepts the old BWCA_PASSWORD name', () => {
    delete process.env.TRIP_PASSWORD
    process.env.BWCA_PASSWORD = 'old-name'
    expect(getTripPassword()).toBe('old-name')
    delete process.env.BWCA_PASSWORD
    expect(() => getTripPassword()).toThrow()
  })
})
