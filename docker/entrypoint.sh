#!/bin/sh
set -e

echo "Aplicando migrations..."
npx prisma migrate deploy

echo "Populando dados de demonstração..."
npx prisma db seed

echo "Iniciando a API..."
exec node dist/main.js
