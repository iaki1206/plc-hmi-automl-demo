# Build stage
FROM node:20-slim AS builder

WORKDIR /app

# Install build dependencies
RUN apt-get update && apt-get install -y \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

COPY package.json pnpm-lock.yaml ./
COPY patches ./patches
RUN corepack enable pnpm && pnpm install

COPY . .
RUN corepack enable pnpm && pnpm run build

# Production stage
FROM node:20-slim

WORKDIR /app

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/drizzle ./drizzle
COPY --from=builder /app/drizzle.config.ts ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/neoagent ./neoagent

# Create directory for datasets and install system dependencies
RUN apt-get update && apt-get install -y \
    iproute2 \
    python3 \
    && rm -rf /var/lib/apt/lists/*

RUN mkdir -p /app/datasets

EXPOSE 3000

ENV NODE_ENV=production
ENV PORT=3000

CMD ["node", "dist/index.js"]

