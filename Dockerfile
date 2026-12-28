FROM node:22-alpine AS web
WORKDIR /web
COPY web/package*.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

FROM node:22-alpine AS api
WORKDIR /api
COPY api/package*.json ./
RUN npm ci
COPY api/ ./
RUN npm run build && npm prune --omit=dev

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=api /api/node_modules ./node_modules
COPY --from=api /api/dist ./dist
COPY --from=api /api/package.json ./
COPY api/seed ./seed
COPY --from=web /web/dist ./public
USER node
EXPOSE 3000
HEALTHCHECK --start-period=20s CMD wget -qO- "http://127.0.0.1:${PORT:-3000}/api/saude" || exit 1
CMD ["node", "dist/main"]
