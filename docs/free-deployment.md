# Free Deployment

Use this zero-cost starter stack:

- Vercel Hobby for the Next.js application
- Supabase Free for PostgreSQL
- Upstash Free for distributed rate limiting
- Cloudflare Workers Free for the one-minute background trigger

Google login and YouTube OAuth do not have hosting charges. OpenAI usage, video
rendering, large media storage, and production social publishing are not
permanently free. Leave those integrations unconfigured until needed; the
health endpoint reports their status.

## 1. Deploy to Vercel Hobby

Push the repository to a private GitHub repository, then import it from
[Vercel](https://vercel.com/new).

Add these core production variables:

```dotenv
APP_MODE="production"
APP_URL="https://YOUR_PROJECT.vercel.app"
NEXTAUTH_URL="https://YOUR_PROJECT.vercel.app"
DATABASE_URL="SUPABASE_TRANSACTION_POOLER_URL"
DIRECT_URL="SUPABASE_DIRECT_OR_SESSION_POOLER_URL"
NEXTAUTH_SECRET="..."
TOKEN_ENCRYPTION_KEY="..."
SUPER_ADMIN_EMAIL="you@example.com"
UPSTASH_REDIS_REST_URL="..."
UPSTASH_REDIS_REST_TOKEN="..."
CRON_SECRET="..."
GOOGLE_AUTH_CLIENT_ID="..."
GOOGLE_AUTH_CLIENT_SECRET="..."
```

Use Supabase's transaction pooler on port `6543` for `DATABASE_URL`. Keep the
direct or session-pooler URL on port `5432` as `DIRECT_URL`.

Generate independent secrets:

```bash
openssl rand -base64 32
openssl rand -base64 32
openssl rand -base64 32
```

Use them for `NEXTAUTH_SECRET`, `TOKEN_ENCRYPTION_KEY`, and `CRON_SECRET`.

Apply migrations before the first deployment:

```bash
npm run db:deploy
```

## 2. Update Google callbacks

Add these exact URLs to the corresponding Google OAuth clients:

```text
https://YOUR_PROJECT.vercel.app/api/auth/callback/google
https://YOUR_PROJECT.vercel.app/api/youtube/callback
```

## 3. Create free Upstash Redis

Create a free Redis database at [Upstash](https://console.upstash.com/), then
copy its REST URL and REST token into Vercel.

## 4. Schedule jobs for free

Vercel Hobby only permits daily cron jobs, so this repository does not define a
Vercel cron. Use a free Cloudflare Worker Cron Trigger.

Create a Worker at
[Cloudflare Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages)
with:

```js
export default {
  async scheduled(_controller, env, context) {
    context.waitUntil(
      fetch(`${env.APP_URL}/api/internal/jobs/process`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${env.CRON_SECRET}`,
        },
      }).then(async (response) => {
        if (!response.ok) {
          throw new Error(
            `ClipFlow background job failed: ${response.status} ${await response.text()}`,
          );
        }
      }),
    );
  },
};
```

Add Worker variables:

```text
APP_URL=https://YOUR_PROJECT.vercel.app
CRON_SECRET=the-same-value-used-in-vercel
```

Under **Settings > Triggers > Cron Triggers**, add:

```text
* * * * *
```

## 5. Verify

Open:

```text
https://YOUR_PROJECT.vercel.app/api/health
```

The response must show `database: "ok"`. Optional integrations may remain
`false`.

## Limitations

- Free platforms enforce usage quotas and offer no uptime guarantee.
- AI generation requires an OpenAI key and deployed media worker.
- Rendered media requires durable object storage.
- Cloudflare scheduled events can be delayed slightly.
