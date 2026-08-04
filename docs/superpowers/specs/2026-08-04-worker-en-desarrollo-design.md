# Worker integrado en desarrollo

## Objetivo

Al ejecutar `bun run dev` desde la raíz, iniciar API, web y worker local para
que las ejecuciones aceptadas no queden pendientes por falta de consumidor.

## Diseño

- Añadir el script raíz `dev:worker`, que delega en `apps/api dev:worker`.
- Incluir `dev:worker` en la ejecución paralela del script raíz `dev`.
- Mantener el worker como proceso independiente de la API: reclama la cola y
  realiza las exportaciones sin bloquear solicitudes HTTP.
- No se modifican los scripts de producción, la cola, ni el comportamiento de
  las ejecuciones.

## Flujo

1. `bun run dev` inicia API, web y worker.
2. La API registra una ejecución como pendiente.
3. El worker local reclama y procesa la ejecución.
4. La web consulta el estado hasta que termine.

## Consideración de coste

Iniciar el worker no ejecuta una consulta por sí mismo. Sin embargo, procesará
cualquier ejecución pendiente que ya exista, lo cual puede generar el coste
estimado de esa ejecución.

## Pruebas

Una prueba del manifiesto raíz verificará que `dev` incluye `dev:worker` y que
ese script delega al worker de `apps/api`.
