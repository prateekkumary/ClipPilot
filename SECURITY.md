# Security Policy

## Reporting

Do not open public issues for security vulnerabilities. Send a private report
to the security contact published by the operator of the deployment, including
reproduction steps and affected versions.

## Production Controls

- Demo mode must never be enabled in production.
- Secrets belong in the deployment platform's encrypted secret store.
- OAuth access and refresh tokens are encrypted with AES-256-GCM before storage.
- API mutation routes require an authenticated workspace session and same-origin
  requests.
- System and workspace permissions are enforced by the centralized ABAC policy.
- Bans and role changes are refreshed from the database for active JWT sessions.
- The final active super administrator cannot be banned, deleted, or demoted.
- Privileged user, workspace, billing-plan, and membership mutations are
  recorded transactionally in the persistent audit log.
- Login and API limits use Upstash Redis in production.
- Worker routes require `CRON_SECRET`.
- Database migrations run as a separate release step.

Rotate `NEXTAUTH_SECRET`, `TOKEN_ENCRYPTION_KEY`, provider credentials, and
worker secrets after any suspected disclosure. Rotating the token encryption
key requires reauthorizing connected external accounts unless a key-versioning
migration is implemented first.
