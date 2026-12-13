#!/bin/sh
set -eu

: "${DATABASE_URL:?Set the application database URL}"
: "${DIRECT_URL:?Set the migration database URL}"
: "${AUTH_SECRET:?Set a session signing secret}"
if [ "${#AUTH_SECRET}" -lt 32 ] || [ "$AUTH_SECRET" = "change-me-in-production-use-openssl-rand-base64-32" ]; then
  echo "Supply a private AUTH_SECRET of at least 32 characters." >&2
  exit 1
fi

# Both commands use DIRECT_URL from prisma.config.ts and must succeed before serving.
echo "Applying migrations..."
./node_modules/.bin/prisma migrate deploy
echo "Applying RLS policies..."
./node_modules/.bin/prisma db execute --file prisma/rls.sql

if [ "${SEED_DEMO:-false}" = "true" ]; then
  node --import tsx ./scripts/seed-demo.ts --if-empty
fi

# The web application only needs the restricted application role.
unset DIRECT_URL POSTGRES_PASSWORD PGPASSWORD PGUSER
echo "Starting application..."
exec "$@"
