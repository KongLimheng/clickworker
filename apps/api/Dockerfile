# syntax=docker/dockerfile:1

# ---- Prune the monorepo down to @repo/api and its workspace dependencies ---
FROM node:22-alpine AS pruner
WORKDIR /app
RUN apk add --no-cache openssl
RUN npm install -g turbo@2.11.14
COPY . .
# turbo prune keeps workspace manifests/sources but not arbitrary root files,
# and all tsconfigs extend the shared root base.
RUN turbo prune @repo/api --docker --out-dir=/out \
 && cp tsconfig.base.json /out/full/tsconfig.base.json

# ---- Install dependencies and build ---------------------------------------
FROM node:22-alpine AS build
WORKDIR /app
RUN apk add --no-cache openssl
# prisma.config.ts reads DATABASE_URL while loading, even for `prisma generate`.
# The real connection URL is provided at runtime, not baked into the image.
ENV DATABASE_URL=postgresql://build:build@localhost:5432/build
COPY --from=pruner /out/json/ ./
COPY --from=pruner /out/full/ ./
RUN npm ci
RUN npx turbo run build --filter=@repo/api... --env-mode=loose

# ---- Runtime stage ---------------------------------------------------------
FROM node:22-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production
RUN apk add --no-cache openssl \
 && mkdir -p /app/apps/api/storage/uploads \
 && chown -R node:node /app

COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/package.json ./package.json
COPY --from=build --chown=node:node /app/apps/api/package.json ./apps/api/package.json
COPY --from=build --chown=node:node /app/apps/api/dist ./apps/api/dist
COPY --from=build --chown=node:node /app/packages/config/package.json ./packages/config/package.json
COPY --from=build --chown=node:node /app/packages/config/dist ./packages/config/dist
COPY --from=build --chown=node:node /app/packages/contracts/package.json ./packages/contracts/package.json
COPY --from=build --chown=node:node /app/packages/contracts/dist ./packages/contracts/dist
COPY --from=build --chown=node:node /app/packages/db/package.json ./packages/db/package.json
COPY --from=build --chown=node:node /app/packages/db/prisma.config.ts ./packages/db/prisma.config.ts
COPY --from=build --chown=node:node /app/packages/db/prisma ./packages/db/prisma
COPY --from=build --chown=node:node /app/packages/db/dist ./packages/db/dist
COPY --from=build --chown=node:node /app/packages/logger/package.json ./packages/logger/package.json
COPY --from=build --chown=node:node /app/packages/logger/dist ./packages/logger/dist
COPY --from=build --chown=node:node /app/packages/redis/package.json ./packages/redis/package.json
COPY --from=build --chown=node:node /app/packages/redis/dist ./packages/redis/dist

USER node
EXPOSE 4000
VOLUME ["/app/apps/api/storage/uploads"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4000/healthz > /dev/null || exit 1

CMD ["node", "apps/api/dist/server.js"]
