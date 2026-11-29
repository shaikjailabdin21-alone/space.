# Database architecture

MongoDB is accessed through Mongoose. IDs below refer to MongoDB ObjectIds.

| Model | Main fields | Relationships and indexes |
| --- | --- | --- |
| User | name, email, passwordHash, role, emailVerified, avatar, timestamps | Unique normalized email; credentials are excluded from public responses. |
| Portfolio | ownerId, title, description, templateId, template, slug, publicUrl, content, design, status, publishedAt, timestamps | References User; owner and update index, unique sparse slug index, status and template indexes. `template` is retained for compatibility; `templateId` is the stable key in the template registry. |
| PortfolioView | portfolioId, ownerId, visitorId, device, referral, visitedAt | References Portfolio and User; used by analytics. |
| OtpChallenge | userId, purpose, challengeId, otpHash, expiresAt, attempts, consumedAt | References User; short-lived challenge and one-time use constraints. |

Portfolio content remains user-owned data; templates define presentation only. Public portfolio retrieval filters on both the requested slug and `status: PUBLISHED`, and removes the owner ID from its response. Existing portfolio documents that predate `templateId` continue to use their `template` key until the next builder save writes both fields.
