# FULNESSLABS Portfolio AI

Monorepo scaffold for a portfolio creation and publishing service. The web app and REST API are separate workspaces, with planned MongoDB, Gemini, and Cloudinary integrations kept behind the backend.

## Requirements and setup

- Node.js 20.9 or newer and npm 10 or newer.
- Run `npm install` at the repository root.
- Copy `frontend/.env.example` to `frontend/.env.local` and `backend/.env.example` to `backend/.env`; set credentials locally when the relevant service is implemented.
- Run `npm run dev` to start both development servers, `npm run build` for the frontend production build, `npm run lint` for frontend linting, and `npm test` for backend tests.
- The API health endpoint is `http://localhost:4000/api/health`. Without `MONGODB_URI`, it accurately reports `not_configured`; MongoDB-backed features are unavailable.
- Email OTP endpoints need three independent secrets of at least 32 characters, MongoDB, and complete SMTP settings. Set them in the existing ignored `backend/.env`; do not replace a local file that already contains credentials. Check SMTP connectivity with `npm run verify:smtp --workspace=@fulnesslabs/backend` after configuring it (the check sends no email).
- Create an admin by setting `ADMIN_EMAIL` to an existing active, verified account and running `npm run provision:admin --workspace=@fulnesslabs/backend`. There is no public admin registration endpoint.

Never commit local `.env` files or place backend secrets in `NEXT_PUBLIC_*` variables. The examples contain no service credentials.

## Repository layout

- `frontend/`: Next.js App Router application in TypeScript, design tokens, routes, and feature/component boundaries.
- `backend/`: Express API in JavaScript ES modules, environment validation, database/provider configuration, middleware, and tests.
- `docs/`: system, database, API, security, and deployment architecture notes.

## Scope

Email/password registration, required email OTP verification at every login, OTP resend controls, password reset, HTTP-only cookie sessions with refresh rotation, and backend auth guards are implemented. Portfolio persistence, AI generation, uploads, publishing, domain management, admin screens, analytics, and production deployment remain future work. Authentication requires configured secrets, MongoDB, and SMTP; no test or placeholder simulates a delivered email.

See [docs/SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md) and the other documents in `docs/`. Continue feature work one stage at a time, validating each stage before proceeding.
