<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# Instrucciones para Contratos compartidos

Antes de editar, ejecuta `bun run project:show <id>` para el módulo afectado y
lee su `README.md` y `module.yaml`.

## Reglas locales

- Los contratos contienen schemas y tipos, no reglas de negocio ni adaptadores.
- Un cambio incompatible debe actualizar API, web y pruebas consumidoras.
- Prefiere imports por subruta pública `@reportes/contratos/<modulo>`.

## Verificación

- `bun test packages/contratos/src`
- `bun run --cwd packages/contratos typecheck`
- `bun run agent:boundaries`
- `bun run agent:check`
