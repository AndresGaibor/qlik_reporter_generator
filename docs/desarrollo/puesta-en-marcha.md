# Puesta en marcha local

## Requisitos

- Bun 1.3 o posterior.
- PostgreSQL 17 o Docker Compose.
- OpenSSL para generar la clave principal.

## Preparación

```bash
bun install
cp .env.example .env
openssl rand -base64 32
```

Copia la salida en `CIFRADO_CLAVE_PRINCIPAL`. Para ejecutar PostgreSQL en contenedor:

```bash
docker compose up -d postgres
bun run db:migrate
bun run dev
```

## Asistente inicial

Abre `/setup` y registra proyecto, dataset, bucket, cuenta de servicio, SMTP y primer administrador. Si la creación del administrador falla, la configuración recién guardada se revierte para permitir un nuevo intento.

## Verificación

```bash
bun run test
bun run typecheck
bun run lint
bun run build
bun run db:check
```
