# Supabase Database Setup

ClipFlow uses Supabase as hosted PostgreSQL through Prisma. It does not require
the Supabase JavaScript SDK or Supabase Auth.

## 1. Create the project

1. Open the [Supabase Dashboard](https://supabase.com/dashboard).
2. Click **New project**.
3. Select an organization and enter a project name.
4. Generate and securely store the database password.
5. Choose the region nearest the application deployment.
6. Wait until the database is ready.

## 2. Copy the connection strings

Open the project and click **Connect**.

For a serverless deployment such as Vercel, copy the **Transaction pooler**
connection string. Use it as `DATABASE_URL`, append the Prisma parameters, and
percent-encode special characters in the password:

```dotenv
DATABASE_URL="postgresql://postgres.PROJECT_REF:PASSWORD@REGION.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1&sslmode=require"
```

Copy the **Direct connection** string for `DIRECT_URL`:

```dotenv
DIRECT_URL="postgresql://postgres:PASSWORD@db.PROJECT_REF.supabase.co:5432/postgres?sslmode=require"
```

Supabase direct connections use IPv6 by default. If the machine running
migrations cannot reach IPv6, use the **Session pooler** connection string on
port `5432` as `DIRECT_URL`.

For a persistent container or VM, the Session pooler on port `5432` can also be
used for `DATABASE_URL`.

## 3. Apply the schema

Set `DATABASE_URL` and `DIRECT_URL` in `.env.local` for local testing, or in the
deployment secret manager. Do not commit either value.

The project URL and publishable key may also be configured for future
browser-side Supabase features:

```dotenv
NEXT_PUBLIC_SUPABASE_URL="https://PROJECT_REF.supabase.co"
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="sb_publishable_..."
```

These are public project identifiers. They do not give Prisma a PostgreSQL
connection and do not replace `DATABASE_URL` or `DIRECT_URL`.

Then run:

```bash
npm run db:check
npm run db:deploy
npm run db:check
```

`db:deploy` applies all committed Prisma migrations to the Supabase `public`
schema.

## 4. Run ClipFlow

Set `APP_MODE="production"` when you want ClipFlow to read and write the real
database. Demo mode intentionally uses mock data for most application flows.

```bash
npm run build
npm start
```

Check:

```bash
curl -s http://localhost:3000/api/health
```

The response should contain:

```json
{
  "database": "ok"
}
```

## Security

- Keep database connection strings server-side.
- Never expose them through `NEXT_PUBLIC_*` variables.
- Use a dedicated Prisma database role for production when possible.
- ClipFlow manages only the `public` schema. Do not add Supabase-managed
  `auth` or `storage` schemas to the Prisma datasource.
- Apply migrations from a release job, not from every application instance.
