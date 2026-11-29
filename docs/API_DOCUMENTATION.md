# REST API

Base path: `/api`. Successful and error responses are JSON. Authentication uses secure HTTP-only cookies in production; owned portfolio routes require authentication.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | API and database connection status. |
| POST | `/auth/register`, `/auth/login`, `/auth/logout`, `/auth/refresh-token` | Account and cookie session operations. |
| GET/PATCH | `/auth/me` | Read or update the signed-in user. |
| GET/POST | `/portfolios` | List or create the current user's portfolios. |
| GET/PATCH/DELETE | `/portfolios/:id` | Read or delete an owned portfolio; PATCH can save changes and publish in one request. |
| PATCH | `/portfolios/:id/publish` | Publish or unpublish an owned portfolio. Response includes `slug` and `publicUrl` after publishing. |
| GET | `/portfolios/templates` | Return available template registry IDs. |
| GET | `/portfolios/public/:slug` | Return only a published portfolio; owner ID is excluded. |
| POST | `/portfolios/upload-signature` | Return a short-lived Cloudinary upload signature to an authenticated user. |
| GET | `/analytics` | Read analytics for the signed-in user. |

## Portfolio fields

Portfolio documents use `ownerId`, `title`, `description`, `templateId`, legacy-compatible `template`, `slug`, `publicUrl`, `content`, `design`, `status`, and timestamps. Uploaded file references live in `content.media` with the secure URL, Cloudinary public ID, response signature, version, and dimensions. Template IDs are stable keys from the frontend registry. New slugs use a normalized name plus the portfolio ObjectId to remain URL-safe and unique.

`POST /portfolios` accepts `title`, optional `description`, `templateId` (or legacy `template`), `content`, `design`, and optional `status`. A UUID `Idempotency-Key` header prevents duplicate create requests. `PATCH /portfolios/:id` accepts updates to those fields. Publish with `{ "status": "PUBLISHED" }`; unpublish with `{ "status": "DRAFT" }`. Public lookup excludes drafts and returns a not-found response for unknown or unpublished slugs.

`POST /portfolios/upload-signature` accepts a client-generated UUID `uploadId`. The API signs a Cloudinary `public_id` scoped to the authenticated owner. The browser uploads directly to Cloudinary and stores the returned asset reference in `content.media`; portfolio saves verify the Cloudinary response signature before accepting those references.

Production portfolio URLs use `https://<slug>.fullnesslabs.online`. DNS and wildcard HTTPS must be configured at the frontend hosting provider; see [Deployment guide](DEPLOYMENT_GUIDE.md).
