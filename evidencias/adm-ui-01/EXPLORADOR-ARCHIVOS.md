# Explorador de archivos — levantamiento

No se rediseñó. Evidencias de superficies existentes para la siguiente
auditoría.

## Superficies

- **Mi carpeta:** raíz del usuario, carpetas, archivos, descarga individual,
  descarga de carpeta y eliminación con confirmación para administradores.
- **Almacenamiento de la organización:** carpetas registradas por usuario,
  ruta técnica, bucket, navegación por prefijos y descarga individual.
- **Carpeta anidada:** navegación por ruta, contenido, descarga de carpeta ZIP
  y descarga individual.

## Datos representativos

- Varias carpetas y archivos.
- Nombres largos.
- Correos largos.
- Fechas distintas.
- Formatos: CSV, CSV.GZ y PARQUET.
- Tamaños desde 18 MB hasta 1 GB.

El contrato de explorador no admite XLSX; no se inventó un archivo Excel.

## Acciones observadas

- Descargar archivo.
- Descargar carpeta en ZIP.
- Eliminar archivo o carpeta en Mi carpeta (administrador), con confirmación.
- Navegar a carpetas y volver a la raíz.
- Alternar Mi carpeta / Almacenamiento de la organización.

## Ausencias observadas

- Sin búsqueda.
- Sin ordenación.
- Sin selección múltiple de archivos.
- Sin subida, renombrado, movimiento ni edición.
- Sin acciones administrativas sobre archivos de la organización.

## Estados

| Estado | Comportamiento actual |
| --- | --- |
| Carpeta con contenido | Carpetas y archivos con metadatos |
| Carpeta vacía | «Esta carpeta está vacía.» |
| Error de consulta | «El servidor tuvo un problema. Por favor intenta más tarde.» sin reintento |
| Acceso denegado | «Acceso denegado» sin reintento ni salida contextual |
| Descarga | Enlace firmado o descarga directa; sin estado visual persistente |

## Límites

- Los errores muestran texto técnico y no ofrecen recuperación.
- La negación de acceso no explica si el problema es de sesión, permiso o
  recurso.
- No hay búsqueda ni paginación visible.
- La descarga de carpeta existe, pero no hay selección múltiple.
- La eliminación está limitada a la carpeta personal del administrador.

Estos puntos se entregaron a la siguiente auditoría; no se modificaron en
ADM-UI-01.
