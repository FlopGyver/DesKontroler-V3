# ── Stage 1 : Build Vue + TypeScript ─────────────────────────
FROM node:22-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# ── Stage 2 : Production ──────────────────────────────────────
FROM node:22-alpine
WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY --from=builder /app/dist ./dist
COPY server ./server

EXPOSE 3001
ENV PORT=3001

VOLUME /app/config

CMD ["node", "--experimental-strip-types", "server/index.ts"]
