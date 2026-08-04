# Diseño: repositorio navegable para agentes de IA

Estado: Aceptado por instrucción directa del usuario
Fecha: 2026-08-04

## Objetivo

Permitir que un agente localice en pocos pasos el módulo responsable, sus límites,
entradas, consumidores, contratos, rutas, pruebas y comandos, sin leer todo el repositorio.

## Principios

- Revelación progresiva: raíz → aplicación → módulo → archivo o símbolo.
- Una fuente canónica genera mapas y tarjetas para evitar documentación divergente.
- Las relaciones documentadas deben apuntar a rutas reales y validarse automáticamente.
- No se modifica la arquitectura funcional ni los cambios locales en curso.
- Se priorizan herramientas Bun pequeñas, sin Nx, base vectorial ni dependencias nuevas.

## Arquitectura de contexto

1. `AGENTS.md` raíz: reglas globales, navegación y gates.
2. `PROJECT_MAP.md`: mapa humano breve del sistema.
3. `project-map.json`: mapa equivalente para herramientas y agentes.
4. `AGENTS.md` y `README.md` en API, web y contratos.
5. `README.md` y `module.yaml` generados para cada módulo funcional.
6. CLI `project:*` para listar, explicar y consultar relaciones.
7. Gates `agent:map` y `agent:check` para detectar documentación obsoleta.

## Fuente canónica

`scripts/agent/catalog.ts` describirá aplicaciones y módulos mediante tipos TypeScript.
Cada registro contendrá propósito, propiedad positiva y negativa, ruta, entradas públicas,
dependencias, contratos, rutas HTTP/UI, pruebas, comandos y documentación relacionada.

El generador escribirá contenido determinista. Los archivos generados incluirán encabezado
de no edición manual y el comando de regeneración.

## Comandos

- `bun run doctor`: diagnosticar entorno y archivos esenciales.
- `bun run project:list`: listar módulos conocidos.
- `bun run project:show <id>`: mostrar tarjeta completa.
- `bun run project:dependencies <id>`: mostrar dependencias.
- `bun run project:dependents <id>`: mostrar consumidores.
- `bun run agent:map`: regenerar mapas y tarjetas.
- `bun run agent:check`: comprobar que lo generado está sincronizado y las rutas existen.
- `bun run check:affected --base=<ref>`: localizar módulos cambiados y ejecutar sus gates.
- `bun run check:quick`: gate rápido para agentes.
- `bun run check`: verificación completa existente más documentación de agentes.

## Seguridad y alcance

Los mapas excluyen `.env`, credenciales, bases locales, descargas, artefactos compilados,
`node_modules`, `.git`, worktrees y archivos binarios. Ningún script imprime valores secretos.
No se añaden herramientas de escritura externa ni acceso a producción.

## Verificación

Una prueba Bun debe fallar antes de implementar y luego validar archivos raíz, scripts,
consulta de relaciones, sincronización determinista y detección de una tarjeta alterada.
Finalmente deben pasar `agent:check`, la prueba focalizada, typecheck y lint de archivos tocados.
