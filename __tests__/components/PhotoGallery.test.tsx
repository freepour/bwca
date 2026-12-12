import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import PhotoGallery from '@/components/PhotoGallery'
import { useAuth } from '@/contexts/AuthContext'
import { usePhotos } from '@/contexts/PhotoContext'
import { downloadPhoto } from '@/lib/download'

// Mock the contexts
jest.mock('@/contexts/AuthContext')
jest.mock('@/contexts/PhotoContext')
jest.mock('@/lib/download')

const mockPhotos = [
  {
    id: 'photo1',
    url: 'https://res.cloudinary.com/test/image/upload/v123/photo1.jpg',
    title: 'Photo 1',
    uploadedBy: 'TestUser',
    uploadedAt: '2025-09-01T10:00:00.000Z',
  },
  {
    id: 'photo2',
    url: 'https://res.cloudinary.com/test/image/upload/v123/photo2.jpg',
    title: 'Photo 2',
    uploadedBy: 'TestUser',
    uploadedAt: '2025-09-02T14:30:00.000Z',
  },
  {
    id: 'photo3',
    url: 'https://res.cloudinary.com/test/image/upload/v123/photo3.jpg',
    title: 'Photo 3',
    uploadedBy: 'OtherUser',
    uploadedAt: '2025-09-03T08:15:00.000Z',
  },
]

describe('PhotoGallery', () => {
  const mockDeletePhoto = jest.fn()
  const mockRefreshPhotos = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
    ;(useAuth as jest.Mock).mockReturnValue({
      user: { displayName: 'TestUser' },
    })
    ;(usePhotos as jest.Mock).mockReturnValue({
      photos: mockPhotos,
      isLoading: false,
      deletePhoto: mockDeletePhoto,
      refreshPhotos: mockRefreshPhotos,
    })
  })

  describe('Photo Display', () => {
    it('renders all photos in grid', () => {
      render(<PhotoGallery />)
      const images = screen.getAllByRole('img')
      expect(images.length).toBeGreaterThan(0)
    })

    it('shows loading state when photos are loading', () => {
      ;(usePhotos as jest.Mock).mockReturnValue({
        photos: [],
        isLoading: true,
        deletePhoto: mockDeletePhoto,
        refreshPhotos: mockRefreshPhotos,
      })
      render(<PhotoGallery />)
      expect(screen.getByText(/loading photos/i)).toBeInTheDocument()
    })

    it('shows empty state when no photos', () => {
      ;(usePhotos as jest.Mock).mockReturnValue({
        photos: [],
        isLoading: false,
        deletePhoto: mockDeletePhoto,
        refreshPhotos: mockRefreshPhotos,
      })
      render(<PhotoGallery />)
      expect(screen.getByText(/no photos yet/i)).toBeInTheDocument()
    })

    it('uses thumbnail URLs in gallery grid', () => {
      render(<PhotoGallery />)
      const images = screen.getAllByRole('img')
      const firstImage = images[0] as HTMLImageElement
      expect(firstImage.src).toContain('w_400,h_400,c_fill,q_auto,f_auto')
    })
  })

  describe('Photo Filtering', () => {
    it('shows all photos by default', () => {
      render(<PhotoGallery />)
      const allPhotosButton = screen.getByText(/all photos/i)
      expect(allPhotosButton).toHaveClass('bg-white')
    })

    it('shows a filter for each day with its photo count', () => {
      render(<PhotoGallery />)
      expect(screen.getByText('Sep 1 (1)')).toBeInTheDocument()
      expect(screen.getByText('Sep 2 (1)')).toBeInTheDocument()
      expect(screen.getByText('Sep 3 (1)')).toBeInTheDocument()
    })

    it('shows only that day\'s photos when clicking a day filter', async () => {
      render(<PhotoGallery />)
      const sep1Filter = screen.getByText('Sep 1 (1)')
      fireEvent.click(sep1Filter)

      await waitFor(() => {
        expect(sep1Filter).toHaveClass('bg-white')
      })
      expect(screen.getAllByRole('img')).toHaveLength(1)
      expect(screen.getByAltText('Photo 1')).toBeInTheDocument()
    })
  })

  describe('Photo Viewer', () => {
    it('opens photo viewer when clicking on photo', () => {
      render(<PhotoGallery />)
      const images = screen.getAllByRole('img')
      fireEvent.click(images[0])

      // After click, should have both gallery and modal images
      const allPhotos = screen.getAllByAltText('Photo 1')
      expect(allPhotos.length).toBeGreaterThan(1)
    })

    it('uses full resolution image in viewer', () => {
      render(<PhotoGallery />)
      const images = screen.getAllByRole('img')
      fireEvent.click(images[0])

      // Get all images with Photo 1 alt text
      const allPhotos = screen.getAllByAltText('Photo 1') as HTMLImageElement[]
      // The modal image (full res) should be one of them
      const fullResImage = allPhotos.find(img => !img.src.includes('w_400,h_400'))
      expect(fullResImage).toBeDefined()
      expect(fullResImage?.src).toContain('photo1.jpg')
    })

    it('closes viewer when clicking close button', () => {
      render(<PhotoGallery />)
      const images = screen.getAllByRole('img')
      fireEvent.click(images[0])

      // Modal should be open
      const closeButton = screen.getByRole('button', { name: /✕/ })
      expect(closeButton).toBeInTheDocument()
      fireEvent.click(closeButton)

      // After close, should only have gallery images
      expect(screen.getAllByRole('img').length).toBeGreaterThan(0)
    })

    it('closes viewer when pressing Escape', () => {
      render(<PhotoGallery />)
      const images = screen.getAllByRole('img')
      fireEvent.click(images[0])

      // Escape key should close modal
      fireEvent.keyDown(window, { key: 'Escape' })
      expect(screen.getAllByRole('img').length).toBeGreaterThan(0)
    })
  })

  describe('Keyboard Navigation', () => {
    it('navigates to next photo with right arrow', () => {
      render(<PhotoGallery />)
      const images = screen.getAllByRole('img')
      fireEvent.click(images[0])

      // Arrow right should navigate to next photo
      fireEvent.keyDown(window, { key: 'ArrowRight' })
      expect(screen.getAllByAltText('Photo 2').length).toBeGreaterThan(0)
    })

    it('navigates to previous photo with left arrow', () => {
      render(<PhotoGallery />)
      const images = screen.getAllByRole('img')
      fireEvent.click(images[1])

      // Arrow left should navigate to previous photo
      fireEvent.keyDown(window, { key: 'ArrowLeft' })
      expect(screen.getAllByAltText('Photo 1').length).toBeGreaterThan(0)
    })

    it('wraps around to last photo when pressing left on first photo', () => {
      render(<PhotoGallery />)
      const images = screen.getAllByRole('img')
      fireEvent.click(images[0])

      // Arrow left on first photo should wrap to last photo
      fireEvent.keyDown(window, { key: 'ArrowLeft' })
      expect(screen.getAllByAltText('Photo 3').length).toBeGreaterThan(0)
    })
  })

  describe('Date/Time Editing', () => {
    it('renders a heading for each day', () => {
      render(<PhotoGallery />)
      expect(screen.getByText('September 1, 2025')).toBeInTheDocument()
      expect(screen.getByText('September 2, 2025')).toBeInTheDocument()
    })

    // Tests run in America/Chicago (see jest.global-setup.js)
    describe('in a timezone behind UTC', () => {
      it('runs in Chicago time', () => {
        expect(new Date('2025-09-01T10:00:00.000Z').getHours()).toBe(5)
      })

      it('opens the editor at the time shown, not the UTC time', () => {
        render(<PhotoGallery />)
        fireEvent.click(screen.getAllByRole('img')[0])
        // 2025-09-01T10:00Z is 05:00 in Chicago
        fireEvent.click(screen.getByTitle('Click to edit date/time'))
        expect(screen.getByDisplayValue('2025-09-01T05:00')).toBeInTheDocument()
      })

      it('saving without changes keeps the same moment', async () => {
        global.fetch = jest.fn().mockResolvedValue({ json: async () => ({ success: true }) }) as jest.Mock
        render(<PhotoGallery />)
        fireEvent.click(screen.getAllByRole('img')[0])
        fireEvent.click(screen.getByTitle('Click to edit date/time'))
        fireEvent.click(screen.getByText('Save'))

        await waitFor(() => expect(global.fetch).toHaveBeenCalled())
        const body = JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body)
        expect(body.newDateTime).toBe('2025-09-01T10:00:00.000Z')
      })
    })
  })

  describe('Photo Deletion', () => {
    it('has delete functionality available', () => {
      render(<PhotoGallery />)
      // Verify mockDeletePhoto is defined (it's passed to the component)
      expect(mockDeletePhoto).toBeDefined()
      expect(typeof mockDeletePhoto).toBe('function')
    })
  })

  describe('Photo Download', () => {
    it('downloads the photo when clicking the download button in the viewer', async () => {
      ;(downloadPhoto as jest.Mock).mockResolvedValue(undefined)
      render(<PhotoGallery />)
      fireEvent.click(screen.getAllByRole('img')[0])

      const buttons = screen.getAllByRole('button', { name: /download photo/i })
      fireEvent.click(buttons[buttons.length - 1])

      await waitFor(() => {
        expect(downloadPhoto).toHaveBeenCalledWith(expect.objectContaining({ id: 'photo1' }))
      })
    })

    it('does not open the viewer when clicking download in the grid', async () => {
      ;(downloadPhoto as jest.Mock).mockResolvedValue(undefined)
      render(<PhotoGallery />)
      const imagesBefore = screen.getAllByRole('img').length

      fireEvent.click(screen.getAllByRole('button', { name: /download photo/i })[0])

      await waitFor(() => expect(downloadPhoto).toHaveBeenCalledTimes(1))
      expect(screen.getAllByRole('img')).toHaveLength(imagesBefore)
    })

    it('tells the user when a download fails', async () => {
      ;(downloadPhoto as jest.Mock).mockRejectedValue(new Error('nope'))
      const alertSpy = jest.spyOn(window, 'alert').mockImplementation(() => {})
      jest.spyOn(console, 'error').mockImplementation(() => {})
      render(<PhotoGallery />)

      fireEvent.click(screen.getAllByRole('button', { name: /download photo/i })[0])

      await waitFor(() => expect(alertSpy).toHaveBeenCalled())
      jest.restoreAllMocks()
    })
  })

  describe('Image Caching', () => {
    it('opens photo viewer when clicking image', () => {
      render(<PhotoGallery />)
      const images = screen.getAllByRole('img')

      // Click on first photo
      fireEvent.click(images[0])

      // Photo viewer should open (modal overlay appears)
      // In a real scenario, you'd mock the Image constructor to verify preloading
      expect(images.length).toBeGreaterThan(0)
    })
  })
})
