FROM node:24-slim AS web
WORKDIR /app
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile --filter "@coherent/web..." && pnpm --dir apps/web build

FROM node:24-slim
WORKDIR /app
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile --prod --filter "@coherent/server..." \
  && mkdir /data && chown node:node /data
COPY --from=web /app/apps/web/dist apps/web/dist
ENV NODE_ENV=production HOST=0.0.0.0 DATA_DIR=/data
USER node
VOLUME /data
EXPOSE 3001
CMD ["node", "apps/server/src/main.ts"]
