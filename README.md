# ClipFlow AI

ClipFlow AI converts long-form YouTube videos into scored, captioned vertical
clips for TikTok, Instagram Reels, and YouTube Shorts.

The repository supports two explicit runtime modes:

- `demo`: realistic mock content and local-only processing for product demos.
- `production`: database-backed authentication, durable jobs, encrypted OAuth
  tokens, distributed rate limits, real provider OAuth, and external media
  processing. Production mode fails at startup when required infrastructure is
  missing.

## Requirements

- Node.js 22 LTS, version 22.13 or newer
- PostgreSQL 15 or newer
- Upstash Redis for distributed production rate limiting
- A dedicated media worker implementing [the worker contract](docs/media-worker-contract.md)
- Provider applications and credentials for the integrations you enable
- Stripe recurring Prices and webhook credentials

For command-by-command setup, use the
[complete local setup guide](docs/local-setup.md).
For Google login and real YouTube channel authorization, use
[the Google OAuth setup guide](docs/google-oauth-youtube.md).
For hosted PostgreSQL, use
[the Supabase database setup guide](docs/supabase-database.md).
For a zero-cost starter deployment, use
[the free deployment guide](docs/free-deployment.md).

## Local Demo

```bash
npm install
cp .env.example .env.local
openssl rand -base64 32
npm run dev
```

Put the generated secret in `NEXTAUTH_SECRET`. Keep `APP_MODE="demo"` for a
database-optional local demonstration.

Open [http://localhost:3000](http://localhost:3000). Demo credentials accept a
valid email and any password with at least eight characters.

## Local Production Mode

1. Copy the production template:

```bash
cp .env.production.example .env.local
```

2. Set real PostgreSQL, Upstash, authentication, OpenAI, media-worker, and
Stripe credentials. Provider OAuth credentials are required for the
integrations you enable.

3. Generate independent secrets:

```bash
openssl rand -base64 32 # NEXTAUTH_SECRET
openssl rand -base64 32 # TOKEN_ENCRYPTION_KEY
openssl rand -base64 32 # CRON_SECRET
openssl rand -base64 32 # MEDIA_WORKER_SECRET
```

4. Apply migrations and start:

```bash
npm ci
npm run db:deploy
npm run build
npm start
```

Production mode does not create fake users, fake OAuth connections, fake jobs,
or fake rendered output.

## Verification

```bash
npm run verify
```

After starting the built server:

```bash
npm run smoke
npm run smoke:browser
npm run test:abac
```

The verification pipeline covers TypeScript, ESLint, Prisma generation,
production compilation, dependency auditing, and HTTP smoke checks.

## Access Model

Platform and workspace access are independent:

| Scope | Role | Access |
| --- | --- | --- |
| System | `SUPER_ADMIN` | Platform users, roles, bans, workspaces, plans, storage, stats, and audit logs |
| System | `ADMIN` | Read-only platform users, workspaces, storage, and stats |
| System | `USER` | No platform administration |
| Workspace | `OWNER` | Full workspace access, including deletion |
| Workspace | `ADMIN` | Content, connections, billing, settings, and members |
| Workspace | `EDITOR` | Generate, edit, and schedule content |
| Workspace | `VIEWER` | Read-only workspace content and analytics |

Set `SUPER_ADMIN_EMAIL` before the first production sign-up. Credential and
OAuth registration both promote that exact email. Keep at least one active
super administrator; the API prevents deleting, banning, or demoting the final
one. Security-sensitive user, workspace, plan, and membership mutations are
stored in the persistent audit log.

## Database

Create local development migrations with:

```bash
npm run db:migrate -- --name describe_the_change
```

Apply committed migrations in CI or a release job:

```bash
npm run db:check
npm run db:deploy
```

Do not run `prisma db push` against production.

## Docker

Build the standalone Next.js image:

```bash
docker build -t clipflow-ai .
docker run --rm -p 3000:3000 --env-file .env.local clipflow-ai
```

Run `npm run db:deploy` as a separate release step before replacing application
containers.

## Production Deployment Checklist

1. Set `APP_MODE="production"` and HTTPS URLs for `APP_URL` and `NEXTAUTH_URL`.
2. Set `SUPER_ADMIN_EMAIL` to the operator account before its first sign-up.
3. Store all secrets in the hosting provider's encrypted secret manager.
4. Apply Prisma migrations before application rollout, including the system
   role and audit log migrations.
5. Configure Upstash Redis and verify rate-limit connectivity.
6. Deploy the media worker and validate `/v1/transcript` and `/v1/render`.
7. Configure exact OAuth redirect URLs:
   - `/api/auth/callback/google`
   - `/api/youtube/callback`
   - `/api/socials/callback/tiktok`
   - `/api/socials/callback/instagram`
8. Set `CRON_SECRET` and schedule `/api/internal/jobs/process` every minute.
   The worker processes clip jobs, due social posts, YouTube channels whose
   15-minute monitoring interval has elapsed, and hourly post analytics.
   Vercel Hobby must use an external scheduler such as a free Cloudflare
   Worker Cron Trigger.
9. Configure Stripe Checkout Prices and register
   `/api/billing/webhook` as a signed webhook endpoint.
10. Check `/api/health` during deployment and container health checks.
11. Configure PostgreSQL automated backups and point-in-time recovery.
12. Configure centralized JSON log collection and alerts for HTTP 5xx rates,
    failed jobs, provider token refresh errors, and database saturation.
13. Test provider publishing with non-production social accounts.
    For TikTok pull-from-URL publishing, verify the media worker's public CDN
    domain or URL prefix in the TikTok developer console.
14. Test each deployed role with a non-production account before launch.
15. Review [SECURITY.md](SECURITY.md) and establish a secret-rotation runbook.

## Architecture

- `src/lib/auth.ts`: credentials and optional Google/GitHub authentication
- `src/lib/api.ts`: validation, authorization, origin checks, and API errors
- `src/lib/abac.ts`: system and workspace ABAC policy definitions
- `src/lib/crypto.ts`: AES-256-GCM token encryption
- `src/lib/rate-limit.ts`: Upstash production rate limits
- `src/lib/youtube.ts`: Google OAuth, channel sync, and token refresh
- `src/lib/social-oauth.ts`: TikTok and Instagram OAuth
- `src/lib/social-posting.ts`: platform publishing adapters
- `src/server/jobs/clip-generation.ts`: durable job orchestration
- `src/server/jobs/social-publishing.ts`: scheduled publishing worker
- `src/app/api/health`: deployment readiness endpoint
- `src/app/api/billing`: Stripe Checkout, portal, invoices, and webhooks
- `prisma/migrations`: versioned PostgreSQL schema

## Important Operational Boundary

The Next.js service orchestrates media work but does not execute FFmpeg inside a
web request. Production deployments must provide the dedicated media worker
documented in [docs/media-worker-contract.md](docs/media-worker-contract.md).
This separation prevents web timeouts and isolates untrusted media processing.
