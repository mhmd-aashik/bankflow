# Stage 1: Build
FROM oven/bun:1 AS builder

WORKDIR /app

ARG APP_NAME

COPY package.json bun.lock ./

RUN bun install --frozen-lockfile

COPY . .

RUN bunx nest build ${APP_NAME}


# Stage 2: Production dependencies
FROM oven/bun:1 AS dependencies

WORKDIR /app

COPY package.json bun.lock ./

RUN bun install --frozen-lockfile --production


# Stage 3: Runtime
FROM node:22-bookworm-slim AS runner

WORKDIR /app

ARG APP_NAME

ENV NODE_ENV=production

COPY --from=dependencies /app/node_modules ./node_modules

COPY --from=builder /app/dist/apps/${APP_NAME}/ ./dist/

COPY package.json ./

RUN chgrp -R 0 /app && \
    chmod -R g=u /app

USER 1001

CMD ["node", "dist/main.js"]