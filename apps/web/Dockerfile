FROM node:22-alpine AS base
# Same pnpm as the root package.json "packageManager".
RUN corepack enable && corepack prepare pnpm@11.1.0 --activate
WORKDIR /app

# The build context is the repo root: the lockfile and the workspace file live there.
FROM base AS builder
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY packages/api/package.json packages/api/
RUN pnpm install --frozen-lockfile --filter @truyenoi/web...
COPY . .
# Also where the compose service "migrate" runs pnpm db:migrate.
WORKDIR /app/apps/web
ENV BUILD_STANDALONE=1
RUN pnpm build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
# Standalone output mirrors the repo layout and carries its own minimal node_modules; static assets and public/ are not part of it.
COPY --from=builder /app/apps/web/.next/standalone ./
COPY --from=builder /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder /app/apps/web/public ./apps/web/public
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
