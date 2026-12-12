'use client'

import { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react'
import { noteIfLoggedOut } from '@/lib/session-client'

interface Photo {
  id: string
  url: string
  title: string
  uploadedBy: string
  uploadedAt: string
}

interface PhotoContextType {
  photos: Photo[]
  isLoading: boolean
  addPhoto: (photo: Photo) => void
  updatePhoto: (id: string, updates: Partial<Photo>) => void
  deletePhoto: (id: string) => Promise<void>
  refreshPhotos: () => Promise<void>
}

const PhotoContext = createContext<PhotoContextType | undefined>(undefined)

export function PhotoProvider({ children }: { children: ReactNode }) {
  const [photos, setPhotos] = useState<Photo[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [deletedPhotoIds, setDeletedPhotoIds] = useState<Set<string>>(() => {
    // Load deleted photo IDs from localStorage on mount
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('deletedPhotoIds')
      if (stored) {
        try {
          return new Set(JSON.parse(stored))
        } catch (e) {
          console.error('Failed to parse deleted photo IDs:', e)
        }
      }
    }
    return new Set()
  })
  // loadPhotos also runs from a listener registered once on mount, so it reads
  // the deleted IDs through a ref; the state value it closed over would be stale.
  const deletedPhotoIdsRef = useRef(deletedPhotoIds)
  deletedPhotoIdsRef.current = deletedPhotoIds

  // Load photos from Cloudinary
  const loadPhotos = async () => {
    try {
      setIsLoading(true)

      const response = await fetch('/api/photos', {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache'
        }
      })
      const data = await response.json()

      if (data.success) {
        // Merge with existing photos to prevent losing optimistically added ones
        setPhotos(prevPhotos => {
          const newPhotos = data.photos
          const existingIds = new Set(newPhotos.map((p: Photo) => p.id))

          // Keep any photos from local state that aren't in the API response yet
          const recentLocalPhotos = prevPhotos.filter(p => !existingIds.has(p.id))

          // Combine: API photos (source of truth) + recent local photos
          // BUT filter out any photos we know have been deleted
          const allPhotos = [...newPhotos, ...recentLocalPhotos]
          return allPhotos.filter(p => !deletedPhotoIdsRef.current.has(p.id))
        })
      } else {
        console.error('Failed to load photos:', data.error)
      }
    } catch (error) {
      console.error('Error loading photos:', error)
    } finally {
      setIsLoading(false)
    }
  }

  // Persist deleted photo IDs to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('deletedPhotoIds', JSON.stringify(Array.from(deletedPhotoIds)))
    }
  }, [deletedPhotoIds])

  // Load photos from Cloudinary on mount
  useEffect(() => {
    loadPhotos()

    // Refresh when tab becomes visible (coming back from another tab/window)
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        loadPhotos()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

  // Refresh photos function
  const refreshPhotos = async () => {
    await loadPhotos()
  }

  const addPhoto = (photo: Photo) => {
    // Add photo optimistically
    setPhotos(prev => [photo, ...prev])

    // Retry fetching from Cloudinary with exponential backoff
    // Cloudinary API can be slow to reflect new uploads
    const retryDelays = [1000, 3000, 5000, 10000] // 1s, 3s, 5s, 10s
    retryDelays.forEach(delay => {
      setTimeout(() => {
        loadPhotos()
      }, delay)
    })
  }

  const updatePhoto = (id: string, updates: Partial<Photo>) => {
    setPhotos(prev => 
      prev.map(photo => 
        photo.id === id ? { ...photo, ...updates } : photo
      )
    )
  }

  const deletePhoto = async (id: string) => {
    const removed = photos.find(photo => photo.id === id)

    // Put the photo back exactly as it was. Don't re-fetch the list to restore
    // it: if the delete failed because the connection dropped, that fetch fails
    // too and the photo stays hidden even though it was never deleted.
    const restore = () => {
      setDeletedPhotoIds(prev => {
        const next = new Set(prev)
        next.delete(id)
        return next
      })
      if (removed) {
        setPhotos(prev => prev.some(photo => photo.id === id) ? prev : [...prev, removed])
      }
    }

    // Mark as deleted and hide it immediately so it can't reappear meanwhile
    setDeletedPhotoIds(prev => new Set(prev).add(id))
    setPhotos(prev => prev.filter(photo => photo.id !== id))

    let data
    try {
      const response = await fetch('/api/delete', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ photoId: id })
      })
      noteIfLoggedOut(response)
      data = await response.json()
    } catch (error) {
      console.error('Error deleting photo:', error)
      restore()
      throw error
    }

    if (!data.success) {
      console.error('Delete failed:', data.error)
      restore()
      throw new Error(data.error || 'Delete failed')
    }
  }

  return (
    <PhotoContext.Provider value={{ photos, isLoading, addPhoto, updatePhoto, deletePhoto, refreshPhotos }}>
      {children}
    </PhotoContext.Provider>
  )
}

export function usePhotos() {
  const context = useContext(PhotoContext)
  if (context === undefined) {
    throw new Error('usePhotos must be used within a PhotoProvider')
  }
  return context
}
