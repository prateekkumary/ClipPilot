# Local Setup Guide

## 1. Install prerequisites

- Node.js 22 LTS, version 22.13 or newer
- npm 10 or newer
- Docker Desktop for the local PostgreSQL container
- OpenSSL

Use the repository Node version:

```bash
nvm install
nvm use
node --version
```

Do not use odd-numbered Node releases for this project.

## 2. Run the complete demo

Demo mode requires no database, Redis, provider account, Stripe account, OpenAI
key, or media worker.

```bash
cd /Users/prateekyadav/ClipPilot
npm ci
cp .env.example .env.local
npm run dev
```

Keep `APP_MODE="demo"` in `.env.local`, then open
[http://localhost:3000](http://localhost:3000).

The sign-in screen accepts any valid email and any password containing at least
eight characters. Registration also works with the stronger password rules
shown in the form.

Verify the optimized server:

```bash
npm run verify
npm start
```

In another terminal:

```bash
npm run smoke
```

If port 3000 is occupied:

```bash
PORT=3010 npm start
SMOKE_BASE_URL=http://localhost:3010 npm run smoke
```

## 3. Start local PostgreSQL

```bash
docker compose up -d postgres
docker compose ps
```

The local connection string is:

```text
postgresql://postgres:postgres@localhost:5432/clipflow
```

Stop the database without deleting data:

```bash
docker compose stop postgres
```

Delete the local database volume only when you intentionally want a clean
database:

```bash
docker compose down -v
```

## 4. Configure production mode locally

```bash
cp .env.production.example .env.local
```

For a non-OAuth local test, set:

```dotenv
APP_URL="http://localhost:3000"
NEXTAUTH_URL="http://localhost:3000"
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/clipflow"
DIRECT_URL="postgresql://postgres:postgres@localhost:5432/clipflow"
```

To use hosted Supabase Postgres instead, follow
[Supabase database setup](supabase-database.md). Use a pooled runtime URL for
`DATABASE_URL` and a direct or session-pooler URL for `DIRECT_URL`.

Generate independent secrets:

```bash
openssl rand -base64 32
openssl rand -base64 32
openssl rand -base64 32
openssl rand -base64 32
```

Use those values for `NEXTAUTH_SECRET`, `TOKEN_ENCRYPTION_KEY`,
`CRON_SECRET`, and `MEDIA_WORKER_SECRET`.

Set `SUPER_ADMIN_EMAIL` to the email that will perform the first production
registration. This value is required in production mode.

Core production startup also requires:

- Upstash Redis REST URL and token
- A strong `CRON_SECRET`

OpenAI, the media worker, storage, Stripe, YouTube, TikTok, and Instagram are
optional integrations. Their features remain unavailable until configured.

## 5. Configure Stripe test mode

Create monthly and yearly recurring Prices for Starter, Creator, and Pro in
Stripe test mode, then put the six `price_...` IDs in `.env.local`.

Install and authenticate the Stripe CLI, then forward signed webhooks:

```bash
stripe login
stripe listen --forward-to localhost:3000/api/billing/webhook
```

Set the displayed `whsec_...` value as `STRIPE_WEBHOOK_SECRET`. Use a Stripe
test secret key for `STRIPE_SECRET_KEY`.

## 6. Configure OAuth providers

For Google login and a real YouTube channel, follow
[Google OAuth and YouTube setup](google-oauth-youtube.md). Use two Web
application OAuth clients in the same Google Cloud project: one for login and
one for YouTube channel authorization.

Register these exact callbacks:

```text
<APP_URL>/api/auth/callback/google
<APP_URL>/api/youtube/callback
<APP_URL>/api/socials/callback/tiktok
<APP_URL>/api/socials/callback/instagram
```

Set both values in each credential pair:

```dotenv
GOOGLE_AUTH_CLIENT_ID="..."
GOOGLE_AUTH_CLIENT_SECRET="..."
YOUTUBE_CLIENT_ID="..."
YOUTUBE_CLIENT_SECRET="..."
```

Use an HTTPS tunnel for provider OAuth testing when a provider requires a
public HTTPS callback. Set the tunnel origin as `APP_URL` and `NEXTAUTH_URL`.

## 7. Apply migrations and run

```bash
npm ci
npm run db:check
npm run db:deploy
npm run build
npm start
```

Open [http://localhost:3000/api/health](http://localhost:3000/api/health).
Production readiness requires HTTP 200 and `"database":"ok"`.

## 8. Run background jobs locally

Production generation and publishing are durable database jobs. Trigger one
generation job and one due scheduled post with:

```bash
curl -fsS \
  -H "Authorization: Bearer $CRON_SECRET" \
  http://localhost:3000/api/internal/jobs/process
```

Run that request every minute during local testing. Vercel deployments use the
schedule in `vercel.json`.

## 9. Docker

Build:

```bash
docker build -t clipflow-ai .
```

Apply migrations from the host or a release job, then run:

```bash
docker run --rm \
  --env-file .env.local \
  -p 3000:3000 \
  clipflow-ai
```

The container runs as a non-root user and includes an HTTP health check.

## 10. Final verification

```bash
npm run verify
npm start
```

Then:

```bash
npm run smoke
curl -I http://localhost:3000/dashboard
```

The dashboard response should include `Cache-Control: private, no-store`,
Content Security Policy, HSTS, frame denial, and MIME-sniffing protection.
