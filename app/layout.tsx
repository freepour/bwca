import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { AuthProvider } from '@/contexts/AuthContext'
import { PhotoProvider } from '@/contexts/PhotoContext'
import { TRIP_COLOR, TRIP_NAME, TRIP_SHORT_NAME } from '@/lib/trip'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: TRIP_NAME === 'BWCA Adventure 2025' ? 'BWCA Photo Share' : TRIP_NAME,
  description: 'Share photos from your trip with friends',
  // Added to an iPhone home screen, it opens full screen under this name.
  // (The icon and manifest come from app/apple-icon.tsx and app/manifest.ts.)
  appleWebApp: { capable: true, title: TRIP_SHORT_NAME, statusBarStyle: 'default' },
}

export const viewport: Viewport = {
  themeColor: TRIP_COLOR,
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <AuthProvider>
          <PhotoProvider>
            <div className="min-h-screen bg-gray-50">
              {children}
            </div>
          </PhotoProvider>
        </AuthProvider>
      </body>
    </html>
  )
}

