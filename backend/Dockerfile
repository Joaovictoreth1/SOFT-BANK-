FROM node:24-bookworm-slim AS dependencies
WORKDIR /app/backend
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev

FROM node:24-bookworm-slim
WORKDIR /app/backend
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 DATABASE_PATH=/app/data/softbank.db
RUN mkdir -p /app/data && chown node:node /app/data
COPY --from=dependencies /app/backend/node_modules ./node_modules
COPY backend/package.json ./
COPY backend/src ./src
COPY frontend /app/frontend
COPY database/schema.sql database/seed.sql /app/database/
USER node
EXPOSE 3000
CMD ["npm", "start"]
