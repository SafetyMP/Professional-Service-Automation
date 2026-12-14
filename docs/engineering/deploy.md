# Deployment Guide

The included Compose stack is for a local demo. Use private database credentials, a restricted application role and a TLS reverse proxy for deployment.

## Prerequisites

- **AUTH_SECRET** — at least 32 characters (`openssl rand -base64 32`)
- **AUTH_URL** — public URL users reach (e.g. `https://psa.example.com`)
- **PostgreSQL 16** with the `psa_app` RLS role (the included Compose setup creates this role on a fresh volume)

Use a separate database for PSA. Give `psa_app` login and database connection privileges, with no superuser, table ownership, schema creation or RLS bypass privileges. Migrations and the policy script need a separate role that can create and manage the application tables. The application uses the public schema.

Fresh policy installation grants `psa_app` schema usage and row operations on the 17 named application tables. **Review existing grants before upgrading.** Previous versions granted broad rights on tables and sequences in the public schema, including default rights on future objects. The current script leaves existing grants in place. Review migration metadata access, schema ownership, role memberships and default grants with the database administrator before allowing real traffic.

## Docker Compose (full stack)

Run the [full stack](../../docker/compose.stack.yml) commands from the repository root. Keep `--project-directory .` so Compose resolves build paths, the initialization script and the project name from that directory. Use a fresh, disposable database volume. The database uses public development passwords and stays on the Compose network. Only the app is published, on the host’s IPv4 loopback interface.

```bash
export AUTH_SECRET="$(openssl rand -base64 32)"
SEED_DEMO=true docker compose --project-directory . -f docker/compose.stack.yml up --build -d
```

Open [the local sign-in page](http://localhost:3000/login) and enter your demo credentials.

| Field | Value |
|-------|-------|
| Organization | `demo-firm` |
| Email | `admin@demo.com` |
| Password | `password123` |

The app starts after Postgres is healthy, migrations succeed and row-level security policies are applied. The entrypoint rejects the sample session secret and values shorter than 32 characters. The command above opts in to demo accounts. The seed checks for existing organizations or users inside a transaction and skips populated databases. The separate development command `npm run db:seed` resets the database.

### Environment variables

| Variable | Default | Purpose |
|----------|---------|---------|
| `AUTH_SECRET` | *(required)* | Session signing secret |
| `AUTH_URL` | `http://localhost:3000` | Public app URL |
| `APP_PORT` | `3000` | Host port mapped to the container |
| `SEED_DEMO` | `false` | Set to `true` only for an empty local demo |

When setting a custom `APP_PORT`, also update any explicit `AUTH_URL` in your shell or `.env`.

### Optional accounting integrations

The default Compose stack leaves Xero and QuickBooks credentials out of the app. Keep live credentials out of demo environments. Before enabling accounting, use a deployment with private database credentials, a stable `AUTH_SECRET`, a public HTTPS `AUTH_URL` and no demo accounts. Disabling seeding leaves existing demo accounts in place.

**If tokens are already encrypted, retrieve the original `ACCOUNTING_TOKEN_ENCRYPTION_KEY`.** Changing it makes existing encrypted tokens unreadable. When setting up encryption for the first time, generate a separate random secret of at least 32 characters once and store it in your secret manager. Supply the same value to every app instance across restarts, upgrades and rollbacks. Production token exchange and refresh require this key. Legacy plaintext tokens are encrypted on the next keyed write. The `v1:` prefix is reserved for encrypted tokens.

Save this [Compose override](https://docs.docker.com/compose/how-tos/multiple-compose-files/merge/) outside the repository as `$HOME/psa-accounting.yaml`. Remove the lines for any unused provider. Have your secret manager supply the variables to the Compose process. Keep only [variable references](https://docs.docker.com/reference/compose-file/interpolation/) in the file.

```yaml
services:
  app:
    environment:
      SEED_DEMO: "false"
      AUTH_URL: "${AUTH_URL:?Set the public HTTPS URL}"
      ACCOUNTING_TOKEN_ENCRYPTION_KEY: "${ACCOUNTING_TOKEN_ENCRYPTION_KEY:?Supply the stable accounting key}"
      XERO_CLIENT_ID: "${XERO_CLIENT_ID:?Supply the Xero client ID}"
      XERO_CLIENT_SECRET: "${XERO_CLIENT_SECRET:?Supply the Xero client secret}"
      QUICKBOOKS_CLIENT_ID: "${QUICKBOOKS_CLIENT_ID:?Supply the QuickBooks client ID}"
      QUICKBOOKS_CLIENT_SECRET: "${QUICKBOOKS_CLIENT_SECRET:?Supply the QuickBooks client secret}"
      QUICKBOOKS_ENV: "${QUICKBOOKS_ENV:-sandbox}"
```

Set `QUICKBOOKS_ENV=production` only for a live QuickBooks connection. Validate the merged configuration with [quiet mode](https://docs.docker.com/reference/cli/docker/compose/config/) to avoid printing resolved credentials. Include your deployment's other override files before the accounting override.

```bash
docker compose --project-directory . -f docker/compose.stack.yml -f "$HOME/psa-accounting.yaml" config --quiet
```

Use the same file order on every `up` or redeploy. Compose validation cannot check that the key matches stored tokens. Register the callback at your public `AUTH_URL` followed by `/api/integrations/xero/callback` or `/api/integrations/quickbooks/callback` before connecting in **Settings → Accounting**.

### Logs and teardown

```bash
docker compose --project-directory . -f docker/compose.stack.yml logs -f app
docker compose --project-directory . -f docker/compose.stack.yml down        # keep data volume
docker compose --project-directory . -f docker/compose.stack.yml down -v   # delete data
```

## Docker image only

Build and run against an existing, ready PostgreSQL instance. Supply both URLs for the same database and public schema. The entrypoint uses `DIRECT_URL` to run migrations and apply RLS, then removes it from the web process environment. Provide the real values using your deployment’s secret manager.

```bash
docker build -t psa-platform .

docker run --rm -p 127.0.0.1:3000:3000 \
  -e DATABASE_URL -e DIRECT_URL -e AUTH_SECRET -e AUTH_URL \
  -e SEED_DEMO=false psa-platform
```

Plan persistent storage for uploaded receipts. The runtime user and group are both 1001. Grant that account write access to the receipt directory at `/app/var/expense-receipts` or set `EXPENSE_RECEIPTS_DIR` to a private writable mount. The sample Compose stack persists only PostgreSQL, so replacing its app container can lose uploaded receipts.

### Pre-built image

Choose a verified release that includes the updated entrypoint and grant policy. An older release such as 0.1.3 predates these changes. Verify the actual release digest before substituting the following image name for the locally built image.

```text
ghcr.io/safetymp/professional-service-automation@sha256:<verified-digest>
```

## Railway and Fly.io

Use the repository Dockerfile and retain its default entrypoint and command. Prepare the database roles before the first deployment and wait for PostgreSQL to be ready. Configure the following values using your platform's private environment settings.

| Variable | Value |
|----------|-------|
| `DATABASE_URL` | Application URL for `psa_app`. Check the role on any automatically attached database URL before using it. |
| `DIRECT_URL` | Migration and policy installation URL for the same database |
| `AUTH_SECRET` | Stable random session secret of at least 32 characters |
| `AUTH_URL` | Public HTTPS URL |
| `SEED_DEMO` | `false` |

Each container applies migrations and RLS before starting the application. Check startup logs before sending traffic. Limit access to deployment configuration and container management because they retain the administrative URL.

## Manual Node deployment

Supply the same variables from your secret manager. Set `EXPENSE_RECEIPTS_DIR` to a private, persistent absolute path writable by the web process because the standalone server changes its working directory. Run the following in a clean deployment directory without a local `.env` file. Keep migrations and policy installation ahead of the web process.

```bash
set -eu
: "${DIRECT_URL:?Set the migration URL}"
: "${DATABASE_URL:?Set the application URL}"
: "${AUTH_SECRET:?Set the session secret}"
: "${AUTH_URL:?Set the public HTTPS URL}"
: "${EXPENSE_RECEIPTS_DIR:?Set a persistent absolute receipt path}"
export SEED_DEMO=false
npm ci
npm run build
mkdir -p .next/standalone/.next/static
cp -R .next/static/. .next/standalone/.next/static/
./node_modules/.bin/prisma migrate deploy
./node_modules/.bin/prisma db execute --file prisma/rls.sql
unset DIRECT_URL POSTGRES_PASSWORD PGPASSWORD PGUSER
HOSTNAME=127.0.0.1 node .next/standalone/server.js
```

Use a process manager and a reverse proxy for TLS termination. Run the migration and policy commands with their own credentials on each deployment.

## Production checklist

- [ ] Use a private `AUTH_SECRET` and remove any demo accounts
- [ ] Set `SEED_DEMO=false`
- [ ] Use TLS (`AUTH_URL` must match the public HTTPS URL)
- [ ] Back up Postgres regularly
- [ ] Restrict database access to the app network
- [ ] Review [`SECURITY.md`](../../.github/SECURITY.md) before exposing to the internet

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| 500 after deploy | Check `AUTH_SECRET` is set and migrations ran |
| Login fails after reseed | Sign out and back in (session validation) |
| RLS errors | Confirm `DATABASE_URL` uses `psa_app`, not superuser |
| Prisma client stale | Run `npx prisma generate` after schema changes |

See also [`docs/engineering/development.md`](development.md) for local development workflows.
