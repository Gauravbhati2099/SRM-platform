import './globals.css';

export const metadata = {
  title: 'Tempsens IT Service Desk',
  description: 'A single starting point for Tempsens IT and SAP support forms.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}