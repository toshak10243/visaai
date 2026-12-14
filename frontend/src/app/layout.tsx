import type { Metadata, Viewport } from 'next';
import { Toaster } from 'sonner';
import './globals.css';
import { AuthProvider } from '@/components/providers/AuthProvider';

export const metadata: Metadata = {
  title: {
    default: 'AbroadOS - AI-Powered Study Abroad Platform',
    template: '%s | AbroadOS',
  },
  description:
    'Plan your study-abroad journey across Canada, Ireland, UAE, Australia and the UK with document review, financial planning, programme shortlisting and mock interview practice.',
  keywords: [
    'study abroad',
    'student visa',
    'AbroadOS',
    'visa checklist',
    'interview preparation',
    'Canada study permit',
    'Ireland study abroad',
    'UAE study abroad',
    'UK study abroad',
    'Australia student visa',
  ],
  authors: [{ name: 'AbroadOS' }],
  creator: 'AbroadOS',
  robots: { index: true, follow: true },
  openGraph: { type: 'website', locale: 'en_IN', siteName: 'AbroadOS' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link
          rel="preload"
          href="/fonts/instrument-sans/InstrumentSans.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body className="bg-[#F8F9FB] text-[#111827] antialiased">
        <AuthProvider>{children}</AuthProvider>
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
  );
}
