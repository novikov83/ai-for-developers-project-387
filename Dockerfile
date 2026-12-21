FROM node:26.15.0-alpine AS build
RUN npm install -g pnpm@12.29.0
WORKDIR /app

COPY backend/package.json backend/pnpm-lock.yaml backend/pnpm-workspace.yaml ./backend/
RUN pnpm --dir backend install --frozen-lockfile
COPY frontend/package.json frontend/pnpm-lock.yaml ./frontend/
RUN pnpm --dir frontend install --frozen-lockfile

COPY backend ./backend
COPY frontend ./frontend
RUN pnpm --dir frontend build \
  && pnpm --dir backend build \
  && pnpm --dir backend install --frozen-lockfile --prod

FROM node:26.15.0-alpine
ENV NODE_ENV=production \
  PORT=3000
WORKDIR /app
COPY --from=build --chown=node:node /app/backend/package.json ./backend/
COPY --from=build --chown=node:node /app/backend/node_modules ./backend/node_modules
COPY --from=build --chown=node:node /app/backend/dist ./backend/dist
COPY --from=build --chown=node:node /app/frontend/dist ./frontend/dist

USER node
WORKDIR /app/backend
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/health" || exit 1
CMD ["node", "dist/server.js"]
