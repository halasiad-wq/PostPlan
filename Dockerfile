FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/package.json
COPY frontend/package.json frontend/package.json
RUN npm ci
COPY backend ./backend
COPY frontend ./frontend
RUN npm run build

FROM node:24-bookworm-slim AS frontend
WORKDIR /app
COPY --from=build --chown=node:node /app/frontend/dist ./frontend/dist
COPY --chown=node:node scripts/frontend.ts ./scripts/frontend.ts
USER node
ENV PORT=3000 HOST=0.0.0.0
EXPOSE 3000
CMD ["node","scripts/frontend.ts"]

FROM node:24-bookworm-slim AS backend
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/backend/package.json ./backend/package.json
COPY --from=build /app/backend/dist ./backend/dist
COPY --from=build /app/backend/db ./backend/db
RUN mkdir -p /app/.data/uploads && chown -R node:node /app/.data
USER node
ENV PORT=8081 HOST=0.0.0.0 NODE_ENV=production
EXPOSE 8081
CMD ["node","backend/dist/server.js"]
