# --- Etapa 1: compilar frontend ---
FROM node:24-slim AS frontend
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm install
COPY frontend/ ./
RUN npm run build

# --- Etapa 2: compilar backend (incluye dependencias nativas) ---
FROM node:24-slim AS backend
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm install
COPY backend/ ./
RUN npm run build && npm prune --omit=dev

# --- Etapa 3: imagen final delgada ---
FROM node:24-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY --from=backend /app/backend/node_modules ./node_modules
COPY --from=backend /app/backend/dist ./dist
COPY --from=backend /app/backend/package.json ./package.json
COPY --from=frontend /app/frontend/dist ./public

ENV STATIC_DIR=/app/public
ENV DB_PATH=/app/data/contabilidad.db
ENV PORT=3000

RUN mkdir -p /app/data
EXPOSE 3000

CMD ["node", "dist/server.js"]
