# Documentación de la plataforma

## Producto activo

- [Mapa del proyecto](../PROJECT_MAP.md): aplicaciones, módulos, dependencias y consumidores.
- [Instrucciones para agentes](../AGENTS.md): navegación, límites y gates globales.
- [Arquitectura](arquitectura/README.md): componentes, límites y flujo de datos.
- [Puesta en marcha](desarrollo/puesta-en-marcha.md): instalación local y asistente inicial.
- [Despliegue](desarrollo/despliegue.md): contenedores, variables y verificaciones.
- [Almacenamiento GCS](operacion/almacenamiento-gcs.md): privacidad, firma y retención de archivos.

## Consulta rápida del código

```bash
bun run project:list
bun run project:show <id>
bun run project:dependencies <id>
bun run project:dependents <id>
bun run agent:boundaries
```

Las tarjetas `README.md` y `module.yaml` de cada módulo se generan desde
`scripts/agent/catalog.ts`. `bun run agent:check` valida tanto su sincronización
como los límites inferidos desde imports, exports públicos, contratos y rutas.

## Historial de implementación

Los documentos de `superpowers/` registran diseños y planes de implementación. No sustituyen la documentación operativa ni las tarjetas generadas desde el código real.
