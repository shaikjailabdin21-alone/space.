# Deployment guide

## Application shape

The frontend is a Vite-built React single page app, not Next.js. It must be deployed as static files with an SPA fallback so every hostname and deep link serves `index.html`. `frontend/public/_redirects` contains the Netlify-style fallback rule. The API is an Express service and MongoDB stores portfolios.

## Production configuration

Configure the frontend build variable `VITE_API_URL` as the absolute API URL ending in `/api` (for example, `https://api.example.com/api`). Configure the backend with `NODE_ENV=production`, `PORT`, `FRONTEND_URL=https://fullnesslabs.online`, `CORS_ORIGINS` for any other app origins, `MONGODB_URI`, the three distinct 32+ character JWT/OTP secrets, SMTP settings, `COOKIE_SECURE=true`, and `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. Keep secrets in the hosting provider's secret store and out of frontend variables. `PUBLIC_PORTFOLIO_DOMAIN` defaults to `fullnesslabs.online`; set it only if the public domain changes. Ensure Mongoose indexes are applied, including the sparse unique portfolio idempotency-key index.

Uploads go directly from the browser to Cloudinary. The builder accepts supported images up to 10 MB and PDFs up to 15 MB for resume/certificate fields. Cloudinary stores the original; public pages request automatic format/quality and responsive-width delivery transformations.

## Wildcard portfolios

The frontend deployment must accept `*.fullnesslabs.online` and serve the same SPA build for those hosts. Its SPA fallback must apply to `/` and unknown routes. The frontend uses the request hostname to look up the matching slug from the API, so a published slug such as `jane-doe-<portfolio-id>` opens at `https://jane-doe-<portfolio-id>.fullnesslabs.online`.

At the DNS provider, point `fullnesslabs.online` to the frontend host using that host's documented apex record, and create a wildcard record `*` pointing to the same frontend deployment (normally a CNAME to the site's assigned hostname, or the A/ALIAS record the host specifies). Enable a wildcard custom domain and wildcard HTTPS certificate at the frontend host. Do not point the wildcard record at the API. Provider-specific target values cannot be determined from this repository; use the assigned target shown in the hosting dashboard.

If the API uses a separate hostname, configure its HTTPS endpoint in `VITE_API_URL`; API CORS permits exact configured app origins plus one-level `*.fullnesslabs.online` portfolio origins. The API itself does not need to serve the wildcard hosts.

## Release checks

- Confirm the frontend host accepts the apex and wildcard domain and has issued HTTPS for both.
- Confirm `https://fullnesslabs.online/` and a made-up subdomain both load the SPA fallback.
- Confirm the API health endpoint reports MongoDB connected.
- Publish a portfolio and verify its returned `publicUrl`, then open that URL directly and refresh it.
- Confirm a draft and an unknown slug return the public not-found page.
