# Espacios de Dataflows (SPACE-01)

## Alcance

La creación de reportes puede elegir el espacio de destino y el detalle permite
mover el Dataflow a otro espacio. El tenant activo no cambia y los permisos de
Qlik Report no se amplían ni se copian a Qlik Cloud.

## Endpoints internos

### `GET /api/reportes/espacios`

Devuelve los destinos que el usuario autenticado puede usar:

- su espacio personal, solo si Qlik lo devuelve con `type = personal` y
  `ownerId` igual a la identidad Qlik de la sesión;
- espacios compartidos con acción `create`, ordenados por nombre.

La consulta reutiliza `GET /api/v1/spaces` del cliente Qlik, sigue los enlaces
de paginación y no expone IDs técnicos en la interfaz. Los espacios administrados
no se ofrecen como destino ordinario.

### `PUT /api/reportes/:flujoId/espacio`

Cuerpo:

```json
{ "espacioId": "uuid-del-espacio" }
```

`espacioId: null` representa el espacio personal. El backend:

1. resuelve el Dataflow dentro de la sesión y tenant activos;
2. valida que el destino compartido siga existiendo y sea compartido;
3. rechaza el espacio actual;
4. rechaza el cambio si hay ejecuciones en `preparando`, `iniciada` o
   `cancelando`;
5. mueve el Dataflow;
6. vuelve a listar el espacio de destino para confirmar la ubicación.

El movimiento usa las APIs públicas de Qlik Cloud Apps:

- `PUT /api/v1/apps/{appId}/space` con `{ spaceId }` para un espacio compartido;
- `DELETE /api/v1/apps/{appId}/space` para el espacio personal.

Referencia: <https://qlik.dev/apis/rest/apps> (`PUT/DELETE /api/v1/apps/{appId}/space`).
El Dataflow usa la misma identidad de recurso (`appId`) que la API de Apps.

### `POST /api/reportes/desde-plantilla`

El campo opcional `espacioId` se valida contra los espacios compartidos con
permiso de creación. `null` crea la copia en el espacio personal; omitido
conserva el comportamiento histórico de heredar el espacio de la plantilla.
La creación usa la copia directa de Qlik (`POST /api/v1/dataflow-apps/{id}/actions/copy`
con `spaceId`), por lo que no se mueve el Dataflow después de crearlo.

## Errores públicos

| Código HTTP | Código | Mensaje |
| --- | --- | --- |
| 400 | `ESPACIO_INVALIDO` | El espacio de destino no es válido |
| 404 | `ESPACIO_NO_DISPONIBLE` | Este espacio ya no está disponible |
| 403 | `FORBIDDEN` | No tienes permiso para mover este reporte |
| 409 | `MISMO_ESPACIO` | El reporte ya está en ese espacio |
| 409 | `EJECUCION_ACTIVA` | No puedes cambiar el espacio mientras hay una ejecución activa |
| 502 | `MOVER_ESPACIO_FALLIDO` | No se pudo cambiar el espacio |
| 502 | `CAMBIO_ESPACIO_NO_CONFIRMADO` | Cambio de espacio sin confirmar |

## Limitaciones verificadas

- **Programaciones:** Qlik no expone en los datos del Dataflow si tiene una
  ejecución programada. La UI informa la limitación y no recrea programaciones.
- **Dependencias:** conexiones, datasets, automatizaciones y otros recursos no se
  mueven con el Dataflow. La UI lo advierte.
- **Permisos efectivos:** la autorización final la aplica Qlik al ejecutar
  `PUT/DELETE /space`; los mocks prueban la traducción de errores, no sustituyen
  una prueba contra un tenant real.
- **Espacio personal:** depende de que la API Spaces devuelva el espacio personal
  de la identidad autenticada. No se inventa un espacio personal si Qlik no lo
  devuelve.
- **Datos históricos:** no se asigna espacio personal a reportes históricos sin
  información; el listado muestra `Espacio no disponible` en lugar de un ID.

## Pruebas de integración

Las pruebas de API cubren listado, creación directa, movimiento, mismo espacio,
ejecución activa, destino inexistente y fallo de confirmación. Las pruebas de UI
cubren creación, selector, búsqueda, estados vacío/error, detalle, advertencias,
movimiento correcto/fallido/desconocido y usuario sin autorización.

La evidencia visual usa el fixture HTTP temporal `apps/web/fixtures-space.ts`;
no se movieron Dataflows productivos.

## SPACE-02 · verificación autoritativa y recuperación

- El movimiento se confirma con `GET /api/v1/items` usando
  `resourceType=app` y `resourceId=<appId>`. Para un destino compartido se
  filtra `spaceId=<id>`; para Personal se usa `spaceId=personal`. Esto evita
  confundir «sigue visible» con «está en el destino».
- La comprobación se reintenta de forma acotada (3 intentos) para tolerar
  consistencia eventual. Si no se confirma, la API responde
  `CAMBIO_ESPACIO_NO_CONFIRMADO`; no se declara éxito.
- Los errores de Qlik se conservan: 401, 403, 400/422, 404, 409, 429 y los
  errores ambiguos. Un error ambiguo se reconcilia con Items antes de responder.
- El estado sin confirmar se guarda por tenant/reporte en `localStorage`. Al
  reabrir el modal se muestra «Comprobar espacio»; esa acción consulta el
  detalle real y compara el destino. No se ejecuta otro movimiento.
- `GET /api/reportes/espacios` devuelve `puedeCrear` y `puedeMover` por espacio.
  Crear exige `create`; mover exige `update`. La autorización local de
  propietario o administrador se aplica también en el endpoint de movimiento.
- La clasificación de cada Dataflow usa Items para distinguir `personal`,
  `compartido` y `desconocido`; un valor ausente ya no se presenta como Personal.
- El listado incorpora el filtro lógico `__personal__`, que excluye ubicaciones
  desconocidas.
- La creación valida el destino y consulta Items después de copiar. Si la copia
  existe pero el registro del catálogo o la ubicación no pueden confirmarse,
  devuelve `registroPendiente`/`ubicacionVerificada=false` y la UI lo advierte;
  conserva el ID y no vuelve a copiar.

### Limitación de la POC

No se dispone de un tenant Qlik de pruebas con credenciales en este entorno. No
se ejecutaron movimientos reales ni se acreditó la semántica de Personal, las
programaciones o las conexiones contra Qlik Cloud. La funcionalidad no debe
habilitarse en producción hasta completar la POC descrita en
`docs/desarrollo/SPACE-02-POC.md`.
