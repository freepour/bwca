'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { User, LogOut, Fingerprint, Trash2 } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { addPasskey, countMyPasskeys, passkeysSupported, removeMyPasskeys } from '@/lib/passkey-client'

export default function UserMenu() {
  const { user, logout } = useAuth()
  const [isOpen, setIsOpen] = useState(false)
  const [canUsePasskey, setCanUsePasskey] = useState(false)
  const [passkeyCount, setPasskeyCount] = useState(0)
  const [passkeyNote, setPasskeyNote] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => setCanUsePasskey(passkeysSupported()), [])

  // Look up passkeys when the menu opens, not on every page load
  useEffect(() => {
    if (!isOpen || !canUsePasskey) return
    let current = true
    countMyPasskeys().then(count => { if (current) setPasskeyCount(count) })
    return () => { current = false }
  }, [isOpen, canUsePasskey])

  const handleAddPasskey = async () => {
    setBusy(true)
    setPasskeyNote('')
    const result = await addPasskey()
    setBusy(false)
    if (result === 'added') {
      setPasskeyCount(count => count + 1)
      setPasskeyNote('Passkey added. Next time, no password.')
    } else if (result === 'already-added') {
      setPasskeyNote('This device already has your passkey.')
    } else if (result === 'failed') {
      setPasskeyNote("Couldn't add a passkey. Try again.")
    }
  }

  const handleRemovePasskeys = async () => {
    if (!window.confirm('Remove all your passkeys? You can still log in with the password.')) return
    setBusy(true)
    setPasskeyNote('')
    const removed = await removeMyPasskeys()
    setBusy(false)
    if (removed) {
      setPasskeyCount(0)
      setPasskeyNote('Passkeys removed.')
    } else {
      setPasskeyNote("Couldn't remove them. Try again.")
    }
  }

  if (!user) return null

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center space-x-2 text-gray-700 hover:text-primary-600 transition-colors"
      >
        <div className="w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center">
          <User className="h-4 w-4 text-primary-600" />
        </div>
        <span className="font-medium">{user.displayName}</span>
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div
              className="fixed inset-0 z-10"
              onClick={() => setIsOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-lg border border-gray-200 z-20"
            >
              <div className="py-2">
                <div className="px-4 py-2 border-b border-gray-100">
                  <p className="text-sm font-medium text-gray-900">{user.displayName}</p>
                  <p className="text-xs text-gray-500">@{user.username}</p>
                </div>

                {canUsePasskey && (
                  <div className="border-b border-gray-100 py-1">
                    <button
                      onClick={handleAddPasskey}
                      disabled={busy}
                      className="w-full flex items-center space-x-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
                    >
                      <Fingerprint className="h-4 w-4" />
                      <span>Add a passkey on this device</span>
                    </button>
                    {passkeyCount > 0 && (
                      <button
                        onClick={handleRemovePasskeys}
                        disabled={busy}
                        className="w-full flex items-center space-x-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                        <span>Remove my passkeys ({passkeyCount})</span>
                      </button>
                    )}
                    {passkeyNote && (
                      <p className="px-4 py-2 text-xs text-gray-600" role="status">{passkeyNote}</p>
                    )}
                  </div>
                )}

                <button
                  onClick={() => {
                    setIsOpen(false)
                    logout()
                  }}
                  className="w-full flex items-center space-x-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Logout</span>
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}
