<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# Instrucciones para Aplicación web

Antes de editar, ejecuta `bun run project:show <id>` para el módulo afectado y
lee su `README.md` y `module.yaml`.

## Reglas locales

- Las rutas se componen en `src/app/router.tsx`.
- Cada módulo consume la API mediante su `api.ts` y contratos compartidos.
- Estados loading, empty y error deben permanecer explícitos.
- No dupliques componentes disponibles en `src/compartido`.

## Verificación

- `bun run dev:web`
- `bun run --cwd apps/web test:run`
- `bun run --cwd apps/web typecheck`
- `bun run agent:boundaries`
- `bun run agent:check`
