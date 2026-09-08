import './globals.css';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export const metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Tempsens IT Service Desk',
    template: '%s | Tempsens IT Service Desk',
  },
  description: 'Find approved Tempsens IT, SAP, hardware, software, and network support forms in one service portal.',
  applicationName: 'Tempsens IT Service Desk',
  keywords: ['Tempsens', 'IT service desk', 'SAP support', 'hardware support', 'software support', 'network support'],
  authors: [{ name: 'Tempsens Instruments' }],
  creator: 'Tempsens Instruments',
  publisher: 'Tempsens Instruments',
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    url: '/',
    siteName: 'Tempsens IT Service Desk',
    title: 'Tempsens IT Service Desk',
    description: 'Find approved Tempsens IT, SAP, hardware, software, and network support forms.',
    locale: 'en_IN',
  },
  twitter: {
    card: 'summary',
    title: 'Tempsens IT Service Desk',
    description: 'Find approved Tempsens IT and SAP support forms in one service portal.',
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