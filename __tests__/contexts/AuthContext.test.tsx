import React from 'react'
import { renderHook, act, waitFor } from '@testing-library/react'
import { AuthProvider, useAuth } from '@/contexts/AuthContext'
import { SESSION_EXPIRED_EVENT } from '@/lib/session-client'

const deadeye = { id: '1', username: 'deadeye', displayName: 'Deadeye' }
const wrapper = ({ children }: { children: React.ReactNode }) => <AuthProvider>{children}</AuthProvider>

describe('AuthContext', () => {
  beforeEach(() => {
    localStorage.clear()
    global.fetch = jest.fn()
  })

  it('logs out someone whose stored login has no server session', async () => {
    // e.g. logged in before sessions existed
    localStorage.setItem('bwca_user', JSON.stringify(deadeye))
    ;(global.fetch as jest.Mock).mockResolvedValue({ json: async () => ({ user: null }) })

    const { result } = renderHook(() => useAuth(), { wrapper })
    expect(result.current.user).toEqual(deadeye) // instant, from storage

    await waitFor(() => expect(result.current.user).toBeNull())
    expect(localStorage.getItem('bwca_user')).toBeNull()
  })

  it('keeps a login the server confirms', async () => {
    localStorage.setItem('bwca_user', JSON.stringify(deadeye))
    ;(global.fetch as jest.Mock).mockResolvedValue({ json: async () => ({ user: deadeye }) })

    const { result } = renderHook(() => useAuth(), { wrapper })
    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith('/api/session', expect.anything()))
    expect(result.current.user).toEqual(deadeye)
  })

  it('stays logged in when the check fails because the network is down', async () => {
    localStorage.setItem('bwca_user', JSON.stringify(deadeye))
    ;(global.fetch as jest.Mock).mockRejectedValue(new TypeError('Failed to fetch'))

    const { result } = renderHook(() => useAuth(), { wrapper })
    await waitFor(() => expect(global.fetch).toHaveBeenCalled())
    await act(async () => {})
    expect(result.current.user).toEqual(deadeye)
  })

  it('logs out when an API call reports the session expired', async () => {
    localStorage.setItem('bwca_user', JSON.stringify(deadeye))
    ;(global.fetch as jest.Mock).mockResolvedValue({ json: async () => ({ user: deadeye }) })
    const { result } = renderHook(() => useAuth(), { wrapper })
    await waitFor(() => expect(global.fetch).toHaveBeenCalled())

    act(() => { window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT)) })

    expect(result.current.user).toBeNull()
  })

  it('tells the server on logout', async () => {
    ;(global.fetch as jest.Mock).mockResolvedValue({ json: async () => ({ user: deadeye }) })
    const { result } = renderHook(() => useAuth(), { wrapper })
    await waitFor(() => expect(result.current.user).toEqual(deadeye))

    act(() => result.current.logout())

    expect(result.current.user).toBeNull()
    expect(global.fetch).toHaveBeenCalledWith('/api/logout', { method: 'POST' })
  })
})
