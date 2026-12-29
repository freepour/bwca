import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { AuthProvider } from '@/contexts/AuthContext'
import { PhotoProvider } from '@/contexts/PhotoContext'
import { TRIP_NAME } from '@/lib/trip'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: TRIP_NAME === 'BWCA Adventure 2025' ? 'BWCA Photo Share' : TRIP_NAME,
  description: 'Share photos from your trip with friends',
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

