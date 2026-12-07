# SPACE-03 · Habilitación y operaciones persistentes

## Habilitación controlada

Las operaciones nuevas están deshabilitadas por defecto mediante variables de
entorno:

```dotenv
ESPACIOS_CREACION_HABILITADA=false
ESPACIOS_MOVIMIENTO_HABILITADO=false
```

- `GET /api/reportes/capacidades` expone el estado a la UI.
- Con creación deshabilitada, el modal conserva la creación heredada de la
  plantilla, oculta el selector y no envía `espacioId`.
- Con movimiento deshabilitado, el control de espacio no se muestra y el
  endpoint responde `CAPACIDAD_NO_HABILITADA`.
- La visualización, el listado y el filtrado de espacios no se deshabilitan.
- Habilitar requiere una decisión explícita de entorno/tenant y la POC.

## Operaciones persistentes

El movimiento usa la tabla durable `solicitudes_idempotentes` con:

- alcance `movimiento-espacio`;
- clave `appId`;
- hash del detalle de la operación;
- respuesta con estado `enviando`, `confirmado`, `rechazado` o `desconocido`,
  tenant, identidad Qlik, espacio origen, destino y referencia.

La fila se crea antes de llamar a Qlik. Una segunda solicitud concurrente para
el mismo `appId` recibe `MOVIMIENTO_EN_CURSO`; no se emite un segundo movimiento.
`localStorage` es solo una ayuda visual.

Endpoints de recuperación:

- `GET /api/reportes/:flujoId/espacio/pendiente`;
- `DELETE /api/reportes/:flujoId/espacio/pendiente` (solo cuando la operación
  ya no está en curso).

El frontend consulta el pendiente del servidor al abrir el modal; si la
ubicación sigue siendo desconocida conserva la incertidumbre. Al comprobar el
recurso y confirmar el destino, limpia la operación durable. No hay reintento
automático.

## Comparación y destinos

- Personal confirmado, compartido confirmado y desconocido se modelan por
  separado.
- Un origen desconocido se intenta resolver con Items; si sigue desconocido, el
  movimiento se bloquea con `UBICACION_DESCONOCIDA`; no se devuelve
  `MISMO_ESPACIO` por una simple ausencia de `spaceId`.
- Crear con `espacioId=null` exige confirmar el espacio personal del
  `usuarioIdQlik` cuando la sesión lo aporta.
- Mover a Personal exige que el Dataflow pertenezca al usuario solicitante; un
  administrador no puede transferirlo silenciosamente a su propio Personal.
- Crear exige `create`; mover exige `update`. Qlik sigue siendo la autoridad
  final.

## Concurrencia

La operación durable bloquea dos movimientos concurrentes del mismo `appId` y
la ejecución comprueba si existe un movimiento pendiente. Queda una ventana
residual entre la comprobación inicial de ejecuciones activas y el registro de
la operación; **no se declara exclusión atómica distribuida**. La POC debe
cerrar esa ventana con el mecanismo transaccional del tenant.

## Limitaciones pendientes

- POC real bloqueada por falta de tenant/credenciales.
- La recuperación durable de **creación parcial** todavía no tiene una fila de
  operación propia; se conserva el `appId` y la UI advierte, pero no existe una
  consulta cross-browser para esa copia. No se vuelve a copiar desde la UI.
- La semántica de Personal con PAT/OAuth/cuenta de servicio debe acreditarse en
  la POC; hasta entonces, las operaciones están deshabilitadas por defecto.
