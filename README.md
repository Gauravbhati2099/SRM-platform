# OrbitDesk Support Portal

Next.js App Router portal for finding IT and SAP support forms.

## Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## SAP request forms

The SAP cards open native portal forms at `/forms/sap-user`, `/forms/sap-customer`, `/forms/sap-vendor`, and `/forms/sap-material`. They no longer depend on Microsoft Forms URLs.

## Microsoft sign-in

Create a Microsoft Entra ID app registration, configure its **Single-page application (SPA)** redirect URI as the exact origin plus `/login` (for example, `http://localhost:3000/login` locally), and set its application (client) ID and directory (tenant) ID as `NEXT_PUBLIC_AZURE_CLIENT_ID` and `NEXT_PUBLIC_AZURE_TENANT_ID`. For local development, copy `.env.example` to `.env.local`, fill in those IDs, and restart `npm run dev`. For deployment, set the same values in the hosting environment and register that deployment's exact `/login` URL in Entra. The existing organization account allowlist remains unchanged by the OrbitDesk rebrand.

The portal first attempts Microsoft Entra silent SSO. An employee already signed in to Microsoft 365 is returned directly to the portal without entering a portal password. If no Entra session is available, Microsoft presents its own account-selection/sign-in screen; the portal never collects a password.

## Local test identities

Set `NEXT_PUBLIC_DEV_AUTH_BYPASS=true` only while running `next dev` locally. The login screen then mimics Microsoft account selection with the seeded development identities, verifies the selected ID with the identity service, and stores only that selected development session. It is unavailable in production builds and signing out clears it. Start the identity service and run `python -m scripts.seed_test_users` from `backend` before using it.

The test identities do not validate the Entra app registration. If Microsoft sign-in cannot start, verify both Azure IDs are set and that the current site's exact `/login` URL is registered as an SPA redirect URI.

This is a UI-development aid, not a substitute for API authorization. Before exposing request or identity APIs outside the intranet, validate Entra access tokens and enforce roles on every API endpoint.

## Vercel deployment

1. Import this repository into Vercel.
2. Use the `Next.js` framework preset.
3. Add the form URL variables from `.env.example` in Project Settings > Environment Variables.
4. Deploy. Vercel uses `vercel.json` and the `npm run build` script automatically.

## Google Search Console

1. Deploy the site to Vercel with a real production domain.
2. Set `NEXT_PUBLIC_SITE_URL` to that exact public URL in Vercel Environment Variables.
3. Add the site in Google Search Console using the Domain or URL-prefix property that matches the deployed URL.
4. Choose HTML tag verification and copy the verification token into `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`.
5. Redeploy, then complete verification in Search Console.
6. Submit `https://your-domain.example/sitemap.xml` in Search Console.

The app exposes `/robots.txt` and `/sitemap.xml` automatically. Search indexing should only be enabled after the production domain, privacy/security notices, and public form links are approved.
