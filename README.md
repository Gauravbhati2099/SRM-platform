# Tempsens IT Service Desk

Next.js App Router portal for finding Tempsens IT and SAP support forms.

## Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Form links

Copy `.env.example` to `.env.local` and set the `NEXT_PUBLIC_*_FORM_URL` values when the Microsoft Forms links are ready. Cards show loading, success, and configuration error states.

## Vercel deployment

1. Import this repository into Vercel.
2. Use the `Next.js` framework preset.
3. Add the form URL variables from `.env.example` in Project Settings > Environment Variables.
4. Deploy. Vercel uses `vercel.json` and the `npm run build` script automatically.

Analytics are disabled by default. Set `NEXT_PUBLIC_ENABLE_ANALYTICS=true` and provide an approved `NEXT_PUBLIC_ANALYTICS_ENDPOINT` only if portal interaction metrics are required. The portal does not track request records.
