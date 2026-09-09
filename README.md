# Tempsens IT Service Desk

Next.js App Router portal for finding Tempsens IT and SAP support forms.

## Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## SAP request forms

The SAP cards open native portal forms at `/forms/sap-user`, `/forms/sap-customer`, `/forms/sap-vendor`, and `/forms/sap-material`. They no longer depend on Microsoft Forms URLs.

## Microsoft sign-in

Create a Microsoft Entra ID app registration with a SPA redirect URI ending in `/login`, then set `NEXT_PUBLIC_AZURE_CLIENT_ID` and `NEXT_PUBLIC_AZURE_TENANT_ID` in `.env.local` or Vercel. The portal accepts only accounts ending in `@tempsens.com`.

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
