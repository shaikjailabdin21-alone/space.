# Security architecture

- **Authentication:** planned JWT sessions use HTTP-only, Secure-in-production, SameSite cookies. Passwords are hashed with bcrypt; plaintext passwords are never stored. Authentication is not implemented yet.
- **Authorization:** roles are assigned server-side; public registration cannot choose ADMIN. Each update/delete checks portfolio/domain ownership against the authenticated user.
- **Validation:** Zod validates environment and future request schemas. MongoDB query operators and submitted IDs are never trusted as authorization evidence.
- **Browser/API boundary:** CORS uses the configured frontend origin. Helmet adds security headers; API requests have a rate limit. Cookie-based state-changing routes will also need CSRF protections when auth is implemented.
- **Secrets:** backend environment variables hold JWT, Gemini, and Cloudinary secrets. `.env` files are ignored; examples contain no credentials. `NEXT_PUBLIC_*` variables are public by design and must never contain secrets.
- **Errors and data exposure:** API errors avoid internal stack details in production. Public portfolio endpoints will use allowlisted fields rather than raw database objects.
- **Uploads and AI:** future routes must validate file types/sizes, use server-generated signed upload parameters, validate AI request size, and enforce usage limits.

Email/password plus email-code authentication is implemented in the backend auth routes. Access and refresh tokens are stored only in HTTP-only cookies; refresh tokens are rotated and represented in MongoDB by a SHA-256 digest. OTP values are HMAC-hashed with a separate server secret and bound to a random challenge ID and purpose. Verification uses constant-time hash comparison, one-time consumption, expiry, per-challenge attempt limits, resend cooldown, and per-IP rate limits. Email delivery errors are returned as failures; OTPs and token values are not written to logs.

The IP limiter currently uses the package's in-process memory store. Before running multiple API instances, configure a shared rate-limit store such as Redis. Admin provisioning is a protected local script that promotes only an existing active, email-verified account; it is not a public registration route. Password reset grants are one-time and expire after ten minutes. Only one refresh session is stored per account, so signing in on a new device replaces the prior refresh session.

Production configuration must provide MongoDB, three distinct strong secrets (two JWT signing secrets and one OTP HMAC secret), SMTP, and secure cookies. `SameSite=None` requires Secure cookies. The examples contain no secrets, and existing local `.env` files should be filled by the project owner rather than replaced by scaffolding.
