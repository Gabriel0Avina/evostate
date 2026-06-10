# ============================================
# EvoState — Dockerfile para desarrollo local
# ============================================

FROM node:20-bullseye-slim

# Dependencias para compilar better-sqlite3 (módulo nativo C++)
RUN apt-get update && apt-get install -y \
    python3 \
    make \
    g++ \
    curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Instalar dependencias
COPY package.json package-lock.json ./
RUN npm ci --legacy-peer-deps

# Copiar código fuente
COPY . .

# Generar cliente Prisma
RUN npx prisma generate

# Crear directorio para la DB y asegurar permisos
RUN mkdir -p /app/prisma

EXPOSE 3000

# Entrypoint: inicializar DB y arrancar en modo dev
COPY docker-entrypoint.sh /docker-entrypoint.sh
RUN chmod +x /docker-entrypoint.sh

ENV NODE_ENV=development
ENV PORT=3000

ENTRYPOINT ["/docker-entrypoint.sh"]
