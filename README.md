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

## Password sign-in

The portal signs in with a seeded test identity's username or test ID and its individually provisioned password. The backend verifies the password, issues a short-lived signed session, and enforces the identity's role permissions on API requests. Passwords are never stored in the frontend.

Seed the identities and provision passwords from `backend` before signing in:

```powershell
python -m scripts.seed_test_users
python -m scripts.set_test_password TEST-001
```

Repeat the password command for each required identity, using a distinct password for every role. The prompt does not echo the password; only a password hash is written to MongoDB. The same setup works locally and against the deployed database when run from a trusted machine with the backend environment configured.

Vercel's `NODE_ENV` is production for both Production and Preview deployments. Do not set it to `development`; the old local-only bypass is no longer used.

Never use one shared password for identities with different roles. Keep `AUTH_TOKEN_SECRET` only in the backend environment; the Render Blueprint generates it. CORS does not authenticate callers.

## Vercel deployment

1. Import this repository into Vercel.
2. Use the `Next.js` framework preset.
3. Add `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_IDENTITY_API_URL` from `.env.example` in Project Settings > Environment Variables. Both should be the same public HTTPS backend URL.
4. Deploy. Vercel uses `vercel.json` and the `npm run build` script automatically.

## Google Search Console

1. Deploy the site to Vercel with a real production domain.
2. Set `NEXT_PUBLIC_SITE_URL` to that exact public URL in Vercel Environment Variables.
3. Add the site in Google Search Console using the Domain or URL-prefix property that matches the deployed URL.
4. Choose HTML tag verification and copy the verification token into `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`.
5. Redeploy, then complete verification in Search Console.
6. Submit `https://your-domain.example/sitemap.xml` in Search Console.

The app exposes `/robots.txt` and `/sitemap.xml` automatically. Search indexing should only be enabled after the production domain, privacy/security notices, and public form links are approved.
