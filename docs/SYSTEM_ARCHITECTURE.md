# System architecture

## Components

- **Next.js frontend (`frontend/`)**: App Router pages and browser-facing UI, built with TypeScript. It talks to the REST API and contains no provider secrets.
- **Express backend (`backend/`)**: owns identity, authorization, validation, portfolio rules, publishing, analytics, and service integrations. Routes/controllers translate HTTP requests to service actions.
- **Service layer**: applies business rules and ownership checks before persistence or provider calls. AI and media providers are called server-side only.
- **MongoDB Atlas / Mongoose**: planned primary persistence layer. Models and indexes will be introduced in the database stage.
- **Gemini and Cloudinary**: planned external providers for content assistance and media. Missing credentials must be surfaced as unconfigured; no fake results are returned.

## Request flow

Browser → Next.js page/API client → Express middleware (CORS, security headers, rate limits, validation/auth) → route/controller → service → Mongoose or external adapter.

Public portfolio routes must use an explicit public projection and return only published portfolios. Private mutations require verified identity and ownership. Admin endpoints require an explicit admin role check.

## Deployment

Frontend and API are separate deployments. The intended public domain is `https://fullnesslabs.online`; API hostname, DNS records, wildcard subdomains, TLS, and custom-domain behavior require deployment decisions and must be verified in a later stage.
