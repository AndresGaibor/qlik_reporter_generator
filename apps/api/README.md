<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# API HTTP

## Responsabilidad

Compone módulos, seguridad, persistencia y rutas Hono.

## Entradas

- `apps/api/src/entradas/bun.ts`
- `apps/api/src/entradas/node.ts`

## Módulos

- **api-nucleo:** `apps/api/src/nucleo` — Primitivas independientes de proveedor para errores, eventos, HTTP, tiempo e idempotencia.
- **api-plataforma:** `apps/api/src/plataforma` — Adaptadores transversales de configuración, correo, HTTP, observabilidad, persistencia y cifrado.
- **api-configuracion:** `apps/api/src/modulos/configuracion` — Gestiona setup, credenciales cifradas, SMTP y límites globales.
- **api-autenticacion-local:** `apps/api/src/modulos/autenticacion-local` — Gestiona contraseñas, sesiones y recuperación de acceso.
- **api-usuarios:** `apps/api/src/modulos/usuarios` — Administra usuarios, roles, límites, activación y estado.
- **api-catalogo:** `apps/api/src/modulos/catalogo` — Sincroniza metadatos BigQuery, publica tablas y asigna permisos directos.
- **api-universos:** `apps/api/src/modulos/universos` — Agrupa tablas por granularidad y controla su visibilidad por usuario.
- **api-reportes:** `apps/api/src/modulos/reportes` — Guarda definiciones seguras de reportes y resuelve orígenes visibles.
- **api-ejecuciones:** `apps/api/src/modulos/ejecuciones` — Construye consultas autorizadas, reserva presupuesto, procesa cola y firma descargas.

## Comandos

- **dev:** `bun run dev:api`
- **test:** `bun test apps/api/src`
- **typecheck:** `bun run --cwd apps/api typecheck`

## Navegación

- Instrucciones locales: `apps/api/AGENTS.md`
- Mapa general: `PROJECT_MAP.md`
