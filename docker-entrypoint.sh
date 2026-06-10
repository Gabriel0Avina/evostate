#!/bin/sh
set -e

echo "🌌 EvoState — Iniciando en modo local..."

# Push schema to SQLite database (creates tables if not exist)
echo "📦 Inicializando base de datos SQLite..."
npx prisma db push --skip-generate 2>/dev/null || npx prisma db push

echo "✅ Base de datos lista"
echo "🚀 Arrancando servidor Next.js en http://localhost:3000"

exec npm run dev
