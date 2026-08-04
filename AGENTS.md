<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# AGENTS.md

## Propósito

Este repositorio implementa una plataforma de reportes seguros sobre BigQuery con
Bun, Hono, React, PostgreSQL y Google Cloud Storage.

Antes de editar, localiza el módulo con `PROJECT_MAP.md` o:

```bash
bun run project:list
bun run project:show <id>
bun run project:dependencies <id>
bun run project:dependents <id>
```

## Inicio rápido

- Instalar: `bun install --frozen-lockfile`
- Diagnosticar: `bun run doctor`
- Desarrollo: `bun run dev`
- Verificación rápida: `bun run check:quick`
- Verificación afectada: `bun run check:affected --base=origin/main`
- Verificación completa: `bun run check`
- Regenerar mapas: `bun run agent:map`
- Auditar límites: `bun run agent:boundaries`
- Validar documentación y límites: `bun run agent:check`

## Navegación

- API y worker: `apps/api`
- Web: `apps/web`
- Contratos: `packages/contratos`
- Arquitectura: `docs/arquitectura/README.md`
- Operación: `docs/operacion`
- Diseño y planes: `docs/superpowers`

## Antes de modificar

1. Lee la tarjeta `README.md` del módulo.
2. Revisa su `module.yaml`.
3. Consulta dependencias y consumidores.
4. Localiza contratos y pruebas existentes.
5. Añade primero una prueba que reproduzca el cambio.
6. Si cambian imports, exports públicos, contratos o rutas, actualiza `scripts/agent/catalog.ts`.
7. Ejecuta el gate focalizado y después los gates afectados.

## Reglas

- La web nunca envía SQL libre ni identificadores físicos arbitrarios.
- La API reconstruye consultas únicamente desde catálogo persistido.
- La API no transporta CSV; el navegador descarga desde GCS mediante URLs firmadas.
- No imprimas ni documentes valores de `.env`, credenciales, bases locales o descargas.
- No edites archivos marcados como generados; modifica `scripts/agent/catalog.ts`.
- Toda dependencia de producción entre módulos debe aparecer en `dependsOn` y consumir una `publicEntrypoint`.
- Después de cambiar relaciones o rutas ejecuta `bun run agent:map && bun run agent:check`.
- No reviertas cambios locales ajenos ni edites migraciones ya aplicadas.
- No desactives pruebas, lint, typecheck ni validaciones de seguridad.

## Terminado

Un cambio termina con pruebas, gates aplicables, documentación/contratos actualizados,
diff revisado y reporte exacto de comandos ejecutados.
