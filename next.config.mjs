const isDev = process.env.NODE_ENV !== 'production';
const requestApiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const identityApiUrl = process.env.NEXT_PUBLIC_IDENTITY_API_URL || 'http://localhost:8001';
const requestApi = new URL(requestApiUrl);
const identityApi = new URL(identityApiUrl);
const apiProtocols = new Set(['http:', 'https:']);
const localBackendConnections = isDev
  ? ' http://localhost:8000 http://127.0.0.1:8000 http://localhost:8001 http://127.0.0.1:8001 ws://localhost:8000 ws://127.0.0.1:8000'
  : '';

if (!apiProtocols.has(requestApi.protocol) || !apiProtocols.has(identityApi.protocol)) {
  throw new Error('API URLs must use HTTP or HTTPS.');
}

const nextConfig = {
  reactStrictMode: true,
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          {
            key: 'Content-Security-Policy',
            value: `default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; img-src 'self' data:; font-src 'self' https://fonts.gstatic.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}; connect-src 'self' ${requestApi.origin} ${identityApi.origin} ${requestApi.protocol === 'https:' ? 'wss' : 'ws'}://${requestApi.host} https://login.microsoftonline.com https://*.msauth.net https://*.msftauth.net${localBackendConnections}; frame-src https://login.microsoftonline.com`,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
