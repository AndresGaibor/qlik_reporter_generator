<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->

# Project Map

## Uso rápido

`bun run project:show <id>` muestra propósito, límites, entradas, contratos,
rutas, pruebas, dependencias y consumidores de un módulo.

## Aplicaciones

| ID | Ruta | Tipo | Responsabilidad |
|---|---|---|---|
| api | `apps/api` | backend | Compone módulos, seguridad, persistencia y rutas Hono. |
| worker | `apps/api` | worker | Reclama ejecuciones, consulta BigQuery y exporta CSV privados a GCS. |
| web | `apps/web` | frontend | Interfaz React para administración, reportes, ejecuciones y descargas. |
| contracts | `packages/contratos` | contracts | Schemas Zod y tipos compartidos entre API y web. |

## Módulos

| ID | Ruta | Depende de | Consumidores |
|---|---|---|---|
| api-nucleo | `apps/api/src/nucleo` | contratos-comun | api-autenticacion-local, api-catalogo, api-configuracion, api-ejecuciones, api-plataforma, api-reportes, api-universos, api-usuarios |
| api-plataforma | `apps/api/src/plataforma` | api-nucleo, api-autenticacion-local, api-configuracion | api-autenticacion-local, api-catalogo, api-configuracion, api-ejecuciones, api-reportes, api-universos, api-usuarios |
| api-configuracion | `apps/api/src/modulos/configuracion` | api-plataforma, api-usuarios, api-nucleo, contratos-configuracion, contratos-autenticacion-local | api-catalogo, api-ejecuciones, api-plataforma |
| api-autenticacion-local | `apps/api/src/modulos/autenticacion-local` | api-plataforma, api-nucleo, contratos-autenticacion-local | api-plataforma, api-usuarios |
| api-usuarios | `apps/api/src/modulos/usuarios` | api-plataforma, api-autenticacion-local, api-nucleo, contratos-usuarios, contratos-autenticacion-local | api-catalogo, api-configuracion, api-reportes, api-universos |
| api-catalogo | `apps/api/src/modulos/catalogo` | api-configuracion, api-usuarios, api-plataforma, api-nucleo, contratos-catalogo, contratos-configuracion, contratos-autenticacion-local | api-ejecuciones, api-reportes, api-universos |
| api-universos | `apps/api/src/modulos/universos` | api-catalogo, api-usuarios, api-plataforma, api-nucleo, contratos-universos, contratos-autenticacion-local | api-ejecuciones, api-reportes |
| api-reportes | `apps/api/src/modulos/reportes` | api-catalogo, api-universos, api-usuarios, api-plataforma, api-nucleo, contratos-reportes, contratos-autenticacion-local | api-ejecuciones |
| api-ejecuciones | `apps/api/src/modulos/ejecuciones` | api-reportes, api-catalogo, api-configuracion, api-plataforma, api-universos, api-nucleo, contratos-ejecuciones, contratos-configuracion, contratos-autenticacion-local | — |
| web-app | `apps/web/src/app` | web-compartido, web-autenticacion, web-setup, web-inicio, web-reportes, web-ejecuciones, web-catalogo, web-universos, web-usuarios, contratos-autenticacion-local | — |
| web-compartido | `apps/web/src/compartido` | contratos-comun | web-app, web-autenticacion, web-catalogo, web-ejecuciones, web-inicio, web-reportes, web-setup, web-universos, web-usuarios |
| web-autenticacion | `apps/web/src/modulos/autenticacion` | web-compartido, contratos-autenticacion-local | web-app |
| web-setup | `apps/web/src/modulos/setup` | web-compartido, contratos-configuracion | web-app |
| web-inicio | `apps/web/src/modulos/inicio` | web-compartido, web-ejecuciones | web-app |
| web-usuarios | `apps/web/src/modulos/usuarios` | web-compartido, contratos-usuarios, contratos-autenticacion-local, web-catalogo, web-universos | web-app |
| web-catalogo | `apps/web/src/modulos/catalogo` | web-compartido, contratos-catalogo | web-app, web-reportes, web-universos, web-usuarios |
| web-universos | `apps/web/src/modulos/universos` | web-compartido, contratos-universos, contratos-catalogo, web-catalogo | web-app, web-reportes, web-usuarios |
| web-reportes | `apps/web/src/modulos/reportes` | web-compartido, contratos-reportes, contratos-catalogo, contratos-universos, web-ejecuciones, web-catalogo, web-universos | web-app |
| web-ejecuciones | `apps/web/src/modulos/ejecuciones` | web-compartido, contratos-ejecuciones | web-app, web-inicio, web-reportes |
| contratos-comun | `packages/contratos/src/comun` | — | api-nucleo, contratos-autenticacion-local, contratos-catalogo, contratos-configuracion, contratos-ejecuciones, contratos-reportes, contratos-universos, contratos-usuarios, web-compartido |
| contratos-autenticacion-local | `packages/contratos/src/autenticacion-local` | contratos-comun | api-autenticacion-local, api-catalogo, api-configuracion, api-ejecuciones, api-reportes, api-universos, api-usuarios, contratos-usuarios, web-app, web-autenticacion, web-usuarios |
| contratos-configuracion | `packages/contratos/src/configuracion` | contratos-comun | api-catalogo, api-configuracion, api-ejecuciones, web-setup |
| contratos-usuarios | `packages/contratos/src/usuarios` | contratos-comun, contratos-autenticacion-local | api-usuarios, web-usuarios |
| contratos-catalogo | `packages/contratos/src/catalogo` | contratos-comun | api-catalogo, web-catalogo, web-reportes, web-universos |
| contratos-universos | `packages/contratos/src/universos` | contratos-comun | api-universos, contratos-reportes, web-reportes, web-universos |
| contratos-reportes | `packages/contratos/src/reportes` | contratos-comun, contratos-universos | api-reportes, web-reportes |
| contratos-ejecuciones | `packages/contratos/src/ejecuciones` | contratos-comun | api-ejecuciones, web-ejecuciones |

## Flujos transversales

- **Setup:** web-setup → api-configuracion → api-plataforma.
- **Catálogo:** web-catalogo → api-catalogo → BigQuery metadata.
- **Definir reporte:** web-reportes → api-reportes → api-catalogo/api-universos.
- **Ejecutar reporte:** web-reportes → api-ejecuciones → BigQuery → GCS.
- **Descargar:** web-ejecuciones → api-ejecuciones → URL firmada → GCS.

## Documentación

- Índice: `docs/INDEX.md`
- Arquitectura: `docs/arquitectura/README.md`
- Puesta en marcha: `docs/desarrollo/puesta-en-marcha.md`
- Despliegue: `docs/desarrollo/despliegue.md`
- Operación GCS: `docs/operacion/almacenamiento-gcs.md`
