# Plataforma de reportes BigQuery - Diseno

## Objetivo

Reconvertir Qlik Automate Creator en una aplicacion para que usuarios finales definan, ejecuten y descarguen reportes CSV basados en tablas autorizadas de un unico dataset BigQuery. La aplicacion opera para una sola organizacion y un solo entorno Google Cloud administrado centralmente.

La API nunca transporta contenido CSV ni guarda archivos en PostgreSQL. Los resultados se exportan desde BigQuery a un bucket privado de Google Cloud Storage (GCS); el cliente obtiene URLs firmadas temporales y descarga los archivos directamente desde GCS.

## Alcance

Incluye:

- Autenticacion local por correo y contrasena.
- Wizard inicial para el primer administrador y configuracion Google Cloud y SMTP.
- Gestion administrativa de usuarios, roles, permisos y limites de costo.
- Catalogo administrado de tablas BigQuery y universos de tablas con diferente granularidad.
- Creador de reportes con columnas y rango de fechas.
- Estimacion BigQuery dry-run y bloqueo previo por limites de costo.
- Ejecucion asincrona, exportacion fragmentada a CSV y descargas directas.
- Auditoria, validacion, manejo de errores y pruebas.

No incluye:

- Qlik, OAuth Qlik, tenants, automatizaciones, dataflows ni compatibilidad de datos existentes.
- SQL libre para usuarios.
- Almacenamiento de archivos CSV en la API o en PostgreSQL.
- Composicion de fragmentos CSV: se conserva el limite de un millon de filas por archivo para Excel.

## Arquitectura

Se mantiene el monorepo, el monolito modular y su infraestructura base:

- API: Bun, Hono, PostgreSQL y Drizzle.
- Cliente: React, TanStack Router, TanStack Query y los componentes y tokens visuales existentes.
- Produccion: Docker con API, worker y PostgreSQL; Google Cloud se usa para BigQuery y GCS.

Se sustituyen los modulos de negocio Qlik por `setup`, `autenticacion`, `usuarios`, `catalogo`, `universos`, `reportes`, `ejecuciones` y `configuracion`. Cada uno conservara las fronteras de dominio, aplicacion, infraestructura y HTTP existentes cuando sean utiles.

El worker Bun procesa una cola persistente en PostgreSQL. Una solicitud HTTP solo valida, reserva presupuesto y registra una ejecucion pendiente. El worker realiza los trabajos BigQuery y las exportaciones, por lo que reinicios de la API no abandonan ejecuciones en curso.

## Navegacion y sistema visual

Se conserva el lenguaje visual actual, en especial el header horizontal, tokens, tipografias, `Button`, `Avatar`, `Icon`, notificaciones y menu movil. No se introducira un nuevo sistema de diseno.

La navegacion superior sera:

- `Inicio`.
- `Reportes`.
- `Nueva consulta`.
- `Descargas`.
- Para administradores: `Usuarios`, `Catalogo` y `Configuracion`.

El header mantiene marca a la izquierda, navegacion centrada y cuenta/cierre de sesion a la derecha. En movil se conserva el menu desplegable actual.

## Identidad y acceso

El correo es el unico identificador de inicio de sesion; no existe un nombre de usuario separado. Las contrasenas se almacenan con hash Argon2id. Las sesiones son HTTP-only y protegidas contra CSRF.

El wizard inicial configura, en este orden funcional:

1. Credencial Google y referencias al proyecto, dataset y bucket GCS.
2. SMTP generico, compatible inicialmente con Google/Gmail.
3. Nombre, correo y contrasena del primer administrador.

La configuracion Google y SMTP se cifra en reposo. El administrador crea usuarios con nombre, correo, rol, permisos y limites. El alta y el restablecimiento envian enlaces de un solo uso, almacenados como hash, con expiracion corta. Se aplican rate limits a login y recuperacion de contrasena.

## Modelo de datos

- `roles`: `id`, `nombre`, `clave`; claves permitidas `admin` y `usuario`.
- `usuarios`: `id`, `nombre`, `correo` unico, `contrasena_hash`, `rol_id`, `activo`, limites diarios, mensuales y por ejecucion opcionales.
- `usuario_tablas` y `usuario_universos`: permisos normalizados. Un permiso de universo expande sus tablas; los permisos directos se combinan y no duplican acceso.
- `configuracion`: unico registro con credenciales cifradas, proyecto, dataset, bucket, limites globales por defecto y retencion.
- `tablas_catalogo`: tabla BigQuery fisica, alias, estado publicado, campo de fecha y columnas/tipos sincronizados.
- `universos`: alias y estado.
- `universo_tablas`: tabla catalogada, nivel/prioridad de granularidad y columnas distintivas del nivel.
- `reportes`: propietario, activo, descripcion, origen logico, columnas seleccionadas, rango de fechas y la tabla fisica resuelta en la ultima definicion.
- `ejecuciones`: reporte, usuario, estado, inicio/fin, bytes y costo estimados/reales, tabla resuelta, total de filas y error seguro cuando corresponda.
- `archivos_ejecucion`: ejecucion, nombre, ruta privada GCS, tamano, numero de filas, estado y expiracion.
- `tokens_contrasena`, `reservas_presupuesto`, `auditoria` y `cola_trabajos`: soporte de seguridad y operacion.

La lista de tablas permitidas no se serializa como JSON dentro de usuarios: las relaciones normalizadas permiten autorizacion, auditoria y revocacion correctas.

## Catalogo y universos

El administrador sincroniza metadatos desde el unico dataset BigQuery, selecciona las tablas que se publican y configura para cada una alias y campo de fecha. Solo las tablas publicadas pueden asignarse a usuarios, previsualizarse o consultarse.

Un universo agrupa tablas equivalentes a distinta granularidad. Tiene un orden explicito, por ejemplo diaria, semanal y mensual, y columnas distintivas de cada nivel. La interfaz muestra el esquema de la tabla mas detallada como referencia.

La resolucion de tabla para una ejecucion es determinista:

1. Si se selecciona al menos una columna distintiva diaria, se usa la tabla diaria.
2. Si no se selecciona una diaria pero se selecciona una semanal, se usa la tabla semanal.
3. Si no se selecciona una diaria ni semanal, se usa la tabla mensual.

Las columnas comunes no fuerzan una tabla mas detallada. El backend verifica que la tabla resultante contiene todas las columnas elegidas y su campo de fecha configurado.

## Flujo de reporte y seguridad de consulta

Crear o editar un reporte guarda una definicion validada de origen, columnas, descripcion y fechas; no inicia un trabajo BigQuery ni consume presupuesto. La accion explicita `Ejecutar` inicia el flujo siguiente y puede volver a usarse despues de modificar la definicion.

1. El usuario elige una tabla o universo al que tiene acceso, columnas y fechas.
2. El servidor vuelve a comprobar permisos, catalogo, tipos y rango de fechas.
3. El servidor resuelve la tabla fisica y construye la consulta exclusivamente con identificadores permitidos del catalogo y parametros tipados para fechas.
4. BigQuery ejecuta dry-run; se calcula costo estimado.
5. Se bloquea la ejecucion si excede el limite por ejecucion, el saldo diario o el mensual, considerando reservas activas de otros trabajos.
6. Una transaccion registra la reserva de presupuesto y la ejecucion pendiente.
7. El worker realiza el trabajo y actualiza costos y estados reales.

No existe SQL introducido por usuarios. Los identificadores no proceden de texto del cliente y los valores se parametrizan. Esto evita inyeccion SQL y reduce errores de esquema.

## Ejecucion y exportacion

Los estados de ejecucion son `pendiente`, `ejecutando`, `completada`, `fallida` y `cancelada`.

El worker materializa de forma temporal el resultado autorizado, cuenta filas y exporta CSV a rutas privadas de GCS. Cada fragmento contiene como maximo 1.000.000 de filas de datos e incluye encabezado propio. Si falla una ejecucion, el worker limpia temporales y objetos parciales cuando sea posible y libera la reserva de presupuesto no consumida.

GCS aplica una regla de ciclo de vida de 24 horas a los objetos de reportes. La cuenta Google usa permisos minimos para ejecutar trabajos BigQuery, leer metadatos requeridos y escribir/firmar objetos del bucket.

## Descargas

Una vez completada, el usuario propietario o un administrador solicita un manifiesto de descarga. La API autoriza la solicitud y produce URLs firmadas individuales que duran 15 minutos. Mientras el objeto exista, el usuario puede solicitar URLs nuevas.

En Chrome y Edge de escritorio, el usuario elige una carpeta una vez mediante File System Access API. El cliente descarga cada archivo secuencialmente y lo escribe por stream, sin conservar chunks en React ni memoria. El progreso global se calcula con bytes terminados mas bytes del archivo actual sobre el total de bytes. Las actualizaciones visuales se limitan para evitar renders excesivos.

Para navegadores sin esa API se ofrecen descargas nativas por archivo; el navegador controla su almacenamiento y puede no exponer progreso exacto a la aplicacion.

## Autorizacion y observabilidad

- Usuarios: solo ven, modifican, ejecutan y descargan sus reportes y ejecuciones, dentro de sus permisos actuales.
- Administradores: gestionan usuarios, catalogo, universos, configuracion y pueden consultar los reportes y ejecuciones de toda la organizacion.
- Cada endpoint vuelve a autorizar el recurso, incluso si el cliente recibio antes un identificador valido.
- Se auditan cambios de usuarios, permisos, configuracion, catalogo, limites y ejecuciones.
- Los mensajes de error al cliente no incluyen credenciales, consultas completas ni detalles internos de Google Cloud.

## Pruebas y criterios de aceptacion

Se desarrollara con pruebas primero para reglas de granularidad, permisos, construccion de consultas, limites y reservas de presupuesto. Tambien habra pruebas de integracion de persistencia y rutas, y pruebas de interfaz para login, administracion, formulario de reporte, estados de ejecucion y progreso de descarga.

La solucion se acepta cuando:

- Qlik y sus rutas, contratos, migraciones y documentacion funcional ya no forman parte del producto.
- Un administrador puede completar el wizard y administrar usuarios, catalogo, universos, permisos y limites.
- Un usuario solo ve tablas, universos, reportes y descargas autorizados.
- Las consultas solo usan identificadores publicados y parametros tipados.
- Dry-run bloquea ejecuciones que exceden cualquier limite configurado.
- Los resultados mayores a un millon de filas se exportan en CSV independientes con encabezado.
- Los CSV se descargan directamente desde GCS mediante URLs firmadas y se eliminan luego de 24 horas.
- Pruebas, typecheck, Biome y build terminan sin errores nuevos.

## Fuera de alcance de la primera implementacion

- Reintentos automaticos configurables y reanudacion por Range.
- Notificaciones al terminar una ejecucion.
- Programacion recurrente de reportes.
- Soporte para multiples organizaciones, proyectos o datasets.
