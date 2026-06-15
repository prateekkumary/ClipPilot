# Google Login and YouTube OAuth

ClipFlow uses two separate Google OAuth clients:

- Google login authenticates the ClipFlow user with OpenID Connect.
- YouTube authorization grants ongoing access to the creator's channel,
  upload library, and Shorts publishing.

Keep both clients in the same Google Cloud project, but create them as separate
Web application credentials. This keeps login scopes separate from the
sensitive YouTube scopes and makes credential rotation safer.

## 1. Create the Google Cloud project

1. Open the [Google Cloud Console](https://console.cloud.google.com/).
2. Create or select a project.
3. Open **APIs & Services > Library**.
4. Enable **YouTube Data API v3**.

## 2. Configure Google Auth Platform

Open **Google Auth Platform** and configure:

- Branding: app name, support email, homepage, privacy policy, and terms URL.
- Audience: choose External unless the app is limited to one Google Workspace
  organization.
- Data Access: add the standard login scopes and these YouTube scopes:
  - `openid`
  - `email`
  - `profile`
  - `https://www.googleapis.com/auth/youtube.readonly`
  - `https://www.googleapis.com/auth/youtube.upload`

While the app is in Testing, add every Google account that will sign in or
connect a YouTube channel as a test user. YouTube refresh tokens for an
External app in Testing normally expire after seven days. Publish the app and
complete Google's scope verification before relying on long-running channel
monitoring in production.

## 3. Create the Google login client

Create an OAuth client with application type **Web application**.

Authorized JavaScript origins:

```text
http://localhost:3000
https://your-domain.example
```

Authorized redirect URIs:

```text
http://localhost:3000/api/auth/callback/google
https://your-domain.example/api/auth/callback/google
```

Store this client's values as:

```dotenv
GOOGLE_AUTH_CLIENT_ID="..."
GOOGLE_AUTH_CLIENT_SECRET="..."
```

The Google button appears automatically on `/sign-in` and `/sign-up` after
both variables are set and the application is restarted.

## 4. Create the YouTube client

Create a second OAuth client with application type **Web application**.

Authorized redirect URIs:

```text
http://localhost:3000/api/youtube/callback
https://your-domain.example/api/youtube/callback
```

Store this client's values as:

```dotenv
YOUTUBE_CLIENT_ID="..."
YOUTUBE_CLIENT_SECRET="..."
```

The app requests offline access and explicit consent so it can store an
encrypted refresh token and continue importing uploads after the browser
session ends.

## 5. Configure the application

Real provider connections require production mode:

```dotenv
APP_MODE="production"
APP_URL="https://your-domain.example"
NEXTAUTH_URL="https://your-domain.example"
```

For local testing, both URLs may be `http://localhost:3000`. The configured
origin must exactly match the callback origin, including scheme and port.

Apply migrations and restart:

```bash
npm run db:deploy
npm run build
npm start
```

Check configuration:

```bash
curl -s https://your-domain.example/api/health
curl -s https://your-domain.example/api/auth/providers
```

The health response should show `googleAuth: true` and `youtube: true`.
The provider response should include `google`.

## 6. Connect a channel

1. Sign in with Google or an email/password account.
2. Open `/connections/youtube`.
3. Click **Continue with YouTube**.
4. Select the Google account that owns or manages the intended channel.
5. Approve the requested read and upload access.
6. Return to ClipFlow and click **Sync now**.

Only workspace Owners and Admins can connect or disconnect a channel. Editors
can sync/import videos, and Viewers have read-only access.

## Troubleshooting

- `redirect_uri_mismatch`: copy the exact callback URI into the matching OAuth
  client. Login and YouTube use different callback paths.
- Google button missing: both `GOOGLE_AUTH_CLIENT_ID` and
  `GOOGLE_AUTH_CLIENT_SECRET` must be present, then restart the app.
- `access_denied` or unverified-app warning: add the Google account as a test
  user or complete app verification.
- Channel reconnects every seven days: the External consent screen is still in
  Testing.
- Wrong channel selected: disconnect it in ClipFlow, revoke the app in the
  Google Account permissions page, then connect again with the correct account.
- No refresh token: revoke the YouTube OAuth grant in the Google Account and
  reconnect. Google may not issue another refresh token for an existing grant.
