<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# Instrucciones para API HTTP

Antes de editar, ejecuta `bun run project:show <id>` para el módulo afectado y
lee su `README.md` y `module.yaml`.

## Reglas locales

- Compón dependencias en `src/app.ts`; no escondas composición dentro de módulos.
- Los módulos funcionales no importan infraestructura interna de otros módulos.
- Rutas HTTP validan contratos y delegan; las reglas viven en aplicación o dominio.
- El worker comparte servicios y repositorios, pero no expone rutas HTTP.

## Verificación

- `bun run dev:api`
- `bun test apps/api/src`
- `bun run --cwd apps/api typecheck`
- `bun run agent:boundaries`
- `bun run agent:check`
