import type { Metadata, Viewport } from 'next'
import { Toaster } from 'sonner'
import './globals.css'
import { AuthProvider } from '@/components/providers/AuthProvider'

export const metadata: Metadata = {
  title: {
    default: 'AbroadOS - AI-Powered Study Abroad Platform',
    template: '%s | AbroadOS',
  },
  description:
    'Prepare your study abroad journey with AI-guided checklists, SOP builder, mock interviews, and university shortlisting. Supporting Canada, Germany, Ireland, UK, and USA.',
  keywords: [
    'study abroad',
    'student visa',
    'AbroadOS',
    'SOP builder',
    'visa checklist',
    'interview preparation',
    'Canada study permit',
    'Germany blocked account',
    'Ireland student visa',
  ],
  authors: [{ name: 'AbroadOS' }],
  creator: 'AbroadOS',
  robots: { index: true, follow: true },
  openGraph: { type: 'website', locale: 'en_IN', siteName: 'AbroadOS' },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Instrument+Sans:ital,wght@0,400..700;1,400..700&display=swap"
          rel="stylesheet"
        />
        <link
          rel="preload"
          href="/fonts/instrument-sans/InstrumentSans.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body className="bg-[#F8F9FB] text-[#111827] antialiased">
        <AuthProvider>
          {children}
        </AuthProvider>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              fontFamily: 'Instrument Sans, system-ui, sans-serif',
              fontSize: '0.875rem',
            },
          }}
        />
      </body>
    </html>
  )
}
