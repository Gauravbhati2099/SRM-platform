import App from '../src/App';
import AuthGate from '../src/AuthGate';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export default function Page() {
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        name: 'Tempsens Instruments',
        url: siteUrl,
        email: 'it-ops@tempsens.com',
      },
      {
        '@type': 'WebSite',
        name: 'Tempsens IT Service Desk',
        url: siteUrl,
        description: 'A single starting point for Tempsens IT, SAP, hardware, software, and network support forms.',
        publisher: { '@type': 'Organization', name: 'Tempsens Instruments' },
      },
    ],
  };

  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} /><AuthGate><App /></AuthGate></>;
}