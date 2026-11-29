# Deployment guide

## Application shape

The frontend is a Vite-built React single page app, not Next.js. It must be deployed as static files with an SPA fallback so every hostname and deep link serves `index.html`. `frontend/public/_redirects` contains the Netlify-style fallback rule. The API is an Express service and MongoDB stores portfolios.

## Production configuration

Set the frontend hosting build variable `VITE_API_URL` to the actual deployed API HTTPS URL ending in `/api`. Production builds fail at startup if this is missing; localhost is only a development default.

Set these backend hosting variables:

- `NODE_ENV=production` and the platform-provided `PORT` (the app defaults to 4000 when running locally).
- `FRONTEND_URL` to the actual deployed frontend origin, with no path.
- `CORS_ORIGINS` to any additional exact browser origins that call the API, comma-separated. Keep `https://fullnesslabs.online` here if it remains an active frontend origin. Origins are matched exactly; no wildcard is used with credentialed cookies.
- `MONGODB_URI`, three distinct secrets of at least 32 characters (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `OTP_HASH_SECRET`), SMTP settings (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`), and `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.
- `COOKIE_SECURE=true`. Keep `COOKIE_SAME_SITE=lax` for same-site deployments. Set `COOKIE_SAME_SITE=none` only when the actual frontend and API are cross-site and the browser needs cross-site cookies; `none` requires Secure cookies. Leave `COOKIE_DOMAIN` empty unless sharing cookies across subdomains is required.

Use the hosting provider's environment/secret settings; do not put backend secrets in frontend variables or commit `.env` files. No Render, Netlify, or other provider-specific environment file is present in this repository. `PUBLIC_PORTFOLIO_DOMAIN` defaults to `fullnesslabs.online`; set it only if the public domain changes. Ensure Mongoose indexes are applied, including the sparse unique portfolio idempotency-key index.

Uploads go directly from the browser to Cloudinary. The builder accepts supported images up to 10 MB and PDFs up to 15 MB for resume/certificate fields. Cloudinary stores the original; public pages request automatic format/quality and responsive-width delivery transformations.

## Wildcard portfolios

The frontend deployment must accept `*.fullnesslabs.online` and serve the same SPA build for those hosts. Its SPA fallback must apply to `/` and unknown routes. The frontend uses the request hostname to look up the matching slug from the API, so a published slug such as `jane-doe-<portfolio-id>` opens at `https://jane-doe-<portfolio-id>.fullnesslabs.online`.

At the DNS provider, point `fullnesslabs.online` to the frontend host using that host's documented apex record, and create a wildcard record `*` pointing to the same frontend deployment (normally a CNAME to the site's assigned hostname, or the A/ALIAS record the host specifies). Enable a wildcard custom domain and wildcard HTTPS certificate at the frontend host. Do not point the wildcard record at the API. Provider-specific target values cannot be determined from this repository; use the assigned target shown in the hosting dashboard.

If the API uses a separate hostname, configure its HTTPS endpoint in `VITE_API_URL`. CORS permits only the exact `FRONTEND_URL` and `CORS_ORIGINS` values. Git hosting domains do not belong in CORS unless a browser frontend hosted on that origin calls the API.

## Release checks

- Confirm the frontend host accepts the apex and wildcard domain and has issued HTTPS for both.
- Confirm `https://fullnesslabs.online/` and a made-up subdomain both load the SPA fallback.
- Confirm the API health endpoint reports MongoDB connected.
- Publish a portfolio and verify its returned `publicUrl`, then open that URL directly and refresh it.
- Confirm a draft and an unknown slug return the public not-found page.
