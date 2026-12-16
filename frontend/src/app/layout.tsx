import type { Metadata, Viewport } from 'next';
import { Toaster } from 'sonner';
import './globals.css';
import { AuthProvider } from '@/components/providers/AuthProvider';

export const metadata: Metadata = {
  metadataBase: new URL('https://digiabroad.com/'),
  applicationName: 'DigiAbroad',
  manifest: '/branding/digiabroad/web/site.webmanifest',
  icons: { icon: [{ url: '/favicon.ico' }, { url: '/branding/digiabroad/web/favicon-32x32.png', sizes: '32x32', type: 'image/png' }], apple: '/apple-icon.png' },
  title: {
    default: 'DigiAbroad - AI-Powered Study Abroad Platform',
    template: '%s | DigiAbroad',
  },
  description:
    'Plan your study-abroad journey across Canada, Ireland, UAE, Australia and the UK with document review, financial planning, programme shortlisting and mock interview practice.',
  keywords: [
    'study abroad',
    'student visa',
    'DigiAbroad',
    'visa checklist',
    'interview preparation',
    'Canada study permit',
    'Ireland study abroad',
    'UAE study abroad',
    'UK study abroad',
    'Australia student visa',
  ],
  authors: [{ name: 'DigiAbroad' }],
  creator: 'DigiAbroad',
  robots: { index: true, follow: true },
  openGraph: { type: 'website', locale: 'en_IN', siteName: 'DigiAbroad', title: 'DigiAbroad - Study Abroad Preparation', images: [{ url: '/branding/digiabroad/logos/horizontal-with-domain.png', width: 1170, height: 308, alt: 'DigiAbroad - digiabroad.com' }] },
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
          href="/fonts/plus-jakarta-sans/PlusJakartaSans-Variable.ttf"
          as="font"
          type="font/ttf"
          crossOrigin="anonymous"
        />
      </head>
      <body className="bg-bg-base text-text-primary antialiased">
        <AuthProvider>{children}</AuthProvider>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              fontFamily: 'var(--font-sans)',
              fontSize: '0.875rem',
            },
          }}
        />
      </body>
    </html>
  );
}
