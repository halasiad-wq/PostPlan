# Stage 1: build the React frontend
FROM node:22-alpine AS web
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend ./
RUN npm run build

# Stage 2: compile the TypeScript API
FROM node:22-alpine AS api
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci
COPY backend ./
RUN npm run build && npm prune --omit=dev

# Stage 3: small runtime image (API serves the built frontend)
FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=api /app/backend/node_modules backend/node_modules
COPY --from=api /app/backend/dist backend/dist
COPY --from=api /app/backend/db backend/db
COPY --from=api /app/backend/package.json backend/package.json
COPY --from=web /app/frontend/dist frontend/dist
WORKDIR /app/backend
USER node
EXPOSE 8080
CMD ["node", "dist/server.js"]
