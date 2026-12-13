FROM node:22-alpine@sha256:2dcba0c1231f6aeb65339ab6c76a46f4c1e5f697de5a48243abdcbf50edbc498 AS base
RUN apk add --no-cache libc6-compat

FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund

FROM deps AS builder
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN ./node_modules/.bin/prisma generate
RUN npm run build

# The entrypoint runs migrations and optionally a TypeScript demo seed.
# Keep both tools, their bin links and platform dependencies from the locked install.
FROM builder AS runtime-deps
RUN npm pkg set "dependencies.prisma=$(node -p 'require("./package.json").devDependencies.prisma')" \
                "dependencies.tsx=$(node -p 'require("./package.json").devDependencies.tsx')" \
 && npm pkg delete devDependencies.prisma devDependencies.tsx \
 && npm prune --omit=dev --offline --ignore-scripts --no-audit --no-fund \
 && ./node_modules/.bin/prisma validate

# Use the builder's Node binary on matching musl, with no package managers.
FROM alpine:3.25.0@sha256:69447917796609cfd4bc55d0e4989e311549510ca3c5ee4eb768e25dce5f78bc AS runner
RUN apk add --no-cache libstdc++=15.2.0-r9 libgcc=15.2.0-r9
COPY --from=base /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/generated ./generated
COPY --from=runtime-deps /app/node_modules ./node_modules
COPY --from=builder /app/scripts/seed-demo.ts ./scripts/seed-demo.ts
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY docker/docker-entrypoint.sh /docker-entrypoint.sh
RUN chmod +x /docker-entrypoint.sh \
 && mkdir -p .next/cache var/expense-receipts \
 && chown -R nextjs:nodejs .next/cache var

USER nextjs:nodejs

EXPOSE 3000
ENTRYPOINT ["/docker-entrypoint.sh"]
CMD ["node", "server.js"]
