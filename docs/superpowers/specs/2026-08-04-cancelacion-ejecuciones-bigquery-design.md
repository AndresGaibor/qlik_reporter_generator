# Cancelacion de ejecuciones BigQuery

## Objetivo

Permitir al propietario de una ejecucion, o a un administrador, cancelar una
exportacion pendiente o en proceso. La cancelacion debe detener el job de
BigQuery cuando exista, liberar la reserva de costo y comunicar un estado final
distinto de un fallo.

## Estados

La maquina de estados de una ejecucion incorpora dos estados:

- `cancelando`: se solicito la cancelacion de una ejecucion reclamada por el
  worker; la confirmacion del job de BigQuery aun esta pendiente.
- `cancelada`: estado terminal. No genera archivos ni permite descargas y su
  reserva de costo queda en cero.

Transiciones permitidas:

- `pendiente` -> `cancelada`
- `procesando` -> `cancelando` -> `cancelada`
- `cancelando` no puede pasar a `completada` ni `fallida`

Los estados `completada` y `fallida` siguen siendo terminales y no admiten
cancelacion.

## Persistencia y concurrencia

La ejecucion conserva el identificador y la ubicacion del job de BigQuery, y
una instantanea autocontenida del script de exportacion. La migracion agrega
esas columnas y extiende la restriccion de estados. La instantanea se persiste
antes de crear el job; por ello el script mostrado no cambia si luego se edita
el reporte o la configuracion de Storage.

La solicitud de cancelacion se realiza con actualizaciones condicionales por
estado. Una ejecucion pendiente se marca `cancelada` y el worker no la puede
reclamar. Una ejecucion en proceso pasa a `cancelando` antes de llamar a
BigQuery. Si el worker crea el job despues de esa solicitud, registra su
referencia, detecta `cancelando`, cancela el job y la finaliza como `cancelada`.
Esto evita que una carrera cree o complete un job despues de cancelar.

Las operaciones de completar o fallar solo actualizan ejecuciones en
`procesando`. La finalizacion por cancelacion solo actualiza ejecuciones en
`cancelando`.

## API y autorizacion

Se expone `POST /ejecuciones/:id/cancelar`. El servicio reutiliza la
autorizacion de lectura: el propietario puede cancelar su ejecucion y un
administrador puede cancelar cualquier ejecucion.

El endpoint rechaza ejecuciones terminales. Para una ejecucion en proceso con
job registrado, el servicio invoca la cancelacion del job con `projectId`,
`jobId` y `location`. La respuesta devuelve la ejecucion actualizada.

Se expone `GET /ejecuciones/:id/script-sql`. Aplica la misma autorizacion de
la ejecucion y devuelve la instantanea del script completo de exportacion. El
script incorpora la URI de GCS de esa ejecucion y reemplaza los parametros
internos por literales SQL seguros para que pueda copiarse y ejecutarse
directamente en la consola de BigQuery. El endpoint no esta disponible hasta
que el worker haya generado y guardado la instantanea. No acepta SQL del
cliente.

## Interfaz

El detalle del reporte muestra `Cancelar ejecucion` mientras la ultima
ejecucion este `pendiente` o `procesando`. La accion solicita confirmacion,
queda deshabilitada durante la peticion y actualiza el estado consultado.

Tambien incluye `Ver script SQL` cuando exista la instantanea. Abre un modal de
solo lectura con el script autocontenido, una accion para copiarlo y una
advertencia: ejecutarlo fuera de la aplicacion requiere permisos para consultar
BigQuery y escribir en el bucket de GCS configurado.

`cancelando` muestra que BigQuery esta confirmando la solicitud. `cancelada`
se presenta como estado final sin controles de descarga.

## Pruebas

Las pruebas cubren:

- transiciones de cola, liberacion de reserva y exclusiones de estados;
- autorizacion y respuesta HTTP de la ruta de cancelacion;
- cancelacion del job de BigQuery con su identificador y ubicacion;
- carrera en la que se solicita cancelar antes de registrar el job;
- boton, confirmacion y estados visibles en el detalle web.
- generacion del script autocontenido, incluida la sustitucion segura de sus
  parametros, su persistencia inmutable y la autorizacion de su endpoint;
- modal, copia y advertencia del script en el detalle web.

No se cambian dependencias ni se ejecutan llamadas reales a BigQuery durante
las pruebas.
