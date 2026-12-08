# Inventario de pantallas y superficies de acceso

## Superficies reales

| Superficie | Ruta / componente | Quién la ve | Función |
| --- | --- | --- | --- |
| Menú de acciones del listado de reportes | `lista-reportes.tsx`, «Acciones de {reporte}» | Propietario o admin | «Ver detalles», «Compartir» |
| Detalle de reporte, acción de encabezado | `pagina-detalle-reporte.tsx`, «Gestionar acceso» | Propietario o admin | Abre el modal de acceso del reporte |
| Modal de acceso a reporte | `modal-compartir-reporte.tsx` + `modal-gestionar-acceso.tsx` | Propietario o admin | Ver, añadir, quitar y cambiar acceso general |
| Detalle de reporte, «Cambiar espacio» | `modal-cambiar-espacio.tsx` | Propietario/admin con capacidad | Mueve el reporte entre espacios de Qlik |
| Listado/detalle de descargas, «Compartir» | `lista-ejecuciones-descarga.tsx`, `detalle-ejecucion-descarga.tsx` | Propietario de la ejecución o admin | Abre el modal de acceso a resultados |
| Modal de acceso a resultados | `modal-compartir-descarga.tsx` + `modal-gestionar-acceso.tsx` | Propietario de la ejecución o admin | Ver, añadir, quitar y cambiar acceso general |
| «Compartidas conmigo» | `vista-reportes-descarga.tsx` | Cualquier usuario | Resultados compartidos de otras personas |
| Reportes compartidos / filtros por espacio | `pagina-reportes.tsx` | Cualquier usuario | Acceso a reportes por compartición o espacio |
| Administración de descargas | `pagina-administracion-descargas.tsx` | Admin no operativo | Consulta resultados de otros usuarios |
| Diagnóstico de ejecución | `pagina-ejecucion-reporte.tsx`, «Ver detalles técnicos» | Admin | Información técnica; no gestiona accesos |
| Inicio de sesión / sesión expirada | `pagina-login.tsx` | Cualquiera | Reautenticación tras 401 |

## Superficies que no existen

- No hay pantalla independiente de «Permisos» por usuario.
- No hay roles de edición, ejecución o descarga configurables desde la app.
- No hay acceso general «Espacio compartido» dentro del modal de acceso; el
  espacio se gestiona en Qlik y no se presenta como permiso heredado.
- No hay solicitud de acceso.
- No hay historial de cambios de permisos.
- No hay compartición de archivos individuales; se comparte la ejecución.
- No hay administración de accesos de reportes separada de la acción del
  propietario.

## Entidades

| Entidad | Qué es | Permiso asociado |
| --- | --- | --- |
| Reporte | Dataflow/app de Qlik registrado en Qlik Report | Compartir reporte concede visibilidad de la ficha en la app |
| Ejecución | Instancia concreta de un reporte | Compartir resultados se aplica a una ejecución |
| Resultados | Salida lógica de una ejecución | Acceso de descarga/consulta |
| Archivos | Objetos generados en GCS | Se descargan si la ejecución es accesible |
| Espacio | Contenedor de Qlik (personal/compartido) | Su acceso lo define Qlik; no se replica en la tabla de compartición |
| Propietario | Usuario que creó el reporte o la ejecución | Puede gestionar acceso; no editable desde la app |
| Usuario | Persona de la organización | Acceso directo por usuario |
| Organización | Tenant activo | Acceso general a toda la organización |

Compartir un reporte no comparte sus ejecuciones ni archivos. Compartir una
ejecución no comparte el reporte ni otras ejecuciones.
