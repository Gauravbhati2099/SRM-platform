import './globals.css';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export const metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'OrbitDesk Support Portal',
    template: '%s | OrbitDesk Support Portal',
  },
  description: 'Find approved IT, SAP, hardware, software, and network support forms in one service portal.',
  applicationName: 'OrbitDesk Support Portal',
  keywords: ['OrbitDesk', 'IT service desk', 'SAP support', 'hardware support', 'software support', 'network support'],
  authors: [{ name: 'OrbitDesk' }],
  creator: 'OrbitDesk',
  publisher: 'OrbitDesk',
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    url: '/',
    siteName: 'OrbitDesk Support Portal',
    title: 'OrbitDesk Support Portal',
    description: 'Find approved IT, SAP, hardware, software, and network support forms.',
    locale: 'en_IN',
  },
  twitter: {
    card: 'summary',
    title: 'OrbitDesk Support Portal',
    description: 'Find approved IT and SAP support forms in one service portal.',
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 },
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}