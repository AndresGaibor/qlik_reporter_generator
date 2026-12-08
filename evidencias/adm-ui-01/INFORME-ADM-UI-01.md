# ADM-UI-01 — Administración de descargas

## Alcance

- Rediseño de `/descargas/administracion` como tabla de escritorio.
- Cierre menor de Gestión de acceso.
- Levantamiento del Explorador de archivos sin rediseñarlo.
- Sin cambios de autorización, API ni persistencia.

Base auditada: `1534ed2`. Commit renderizado: ver `COMMIT.txt`.

## Gestión de acceso

- **403/404:** se bloquea Guardar; solo queda Cerrar. El borrador se conserva
  detrás de la confirmación de descarte. No se ofrece un reintento idéntico.
- **Errores temporales:** conservan el borrador y permiten reintentar.
- **Toda la organización:** el propietario sigue visible en una fila compacta
  no editable; no se muestran buscador ni lista editable.
- **Textos:** se retiraron descripciones redundantes. Se conserva el alcance.
  Se usan «Cargando accesos…», «Buscar por nombre o correo» y «No se
  encontraron personas».
- **Confirmación de organización:** informa la sustitución de N accesos
  individuales y el alcance de archivos; no repite la misma consecuencia tres
  veces.
- **Seguimiento sin acceso:** título único «Reporte completado», mensaje «No
  tienes acceso a los resultados» y solo Registros exportados y Duración total.
  Se retiraron BigQuery, bytes, costo y métricas de archivos. No se presenta la
  ocultación como control de seguridad.

## Administración

### Estructura

1. Encabezado sin subtítulo prometedor.
2. Barra de búsqueda y filtros.
3. Tabla semántica.
4. Rango y paginación.

### Tabla

- Columnas: Reporte, Usuario, Ejecución, Estado, Acciones.
- Una fila por ejecución; sin tarjetas ni encabezados de usuario repetidos.
- 25 filas por página, paginación local sobre el arreglo completo.
- Reporte con peso medio y salto de línea; sin enlace llamativo.
- Usuario: correo real; «Usuario sin identificar» si falta.
- Fecha de creación/inicio, formato consistente.
- Estado operativo con punto de color y texto, sin badge relleno por celda.

### Búsqueda y filtros

- Búsqueda parcial por reporte, usuario o correo; insensible a mayúsculas y
  acentos.
- Filtros de usuario, estado operativo y período; orden recientes/antiguas.
- Se combinan y se reflejan en la URL. Al volver del detalle se conservan.
- «Limpiar filtros» solo con filtros activos y sin duplicarse en el estado vacío.

### Acciones

| Estado operativo | Acción |
| --- | --- |
| Archivos disponibles | Ver archivos |
| Resultados incompletos | Ver resultados |
| En espera / Procesando datos / Preparando archivos / Cancelación solicitada | Ver progreso |
| Fallida / Cancelada / Sin registros / Archivos eliminados / Disponibilidad desconocida | Ver detalle |

No se usa «Ver archivos» cuando la disponibilidad no es efectiva. Se reutiliza
el detalle `/descargas/ejecuciones/:id`; el breadcrumb indica «Administración» y
el regreso conserva filtros y página.

### Estados de pantalla

- Carga: encabezado y estructura de tabla con filas skeleton.
- Sin ejecuciones: «No hay ejecuciones de otros usuarios».
- Sin coincidencias: «No hay ejecuciones para estos filtros» + Limpiar filtros.
- Error: «No se pudieron cargar las ejecuciones»; sin mensaje técnico.
- Error con datos previos: banner de datos desactualizados y Reintentar.

### Ancho

La ruta administrativa usa el contenedor de 1680 px; a 1920 la tabla ocupa
1582 px. A 1366 y 1440 mantiene los mismos controles y columnas.

## Verificación

- `tsc --noEmit`: OK.
- Frontend: 64 archivos / 315 pruebas, 0 fallos.
- `biome check`: OK.
- `vite build`: OK.
- Pruebas nuevas: mapeo de estados/acciones, tabla, búsqueda, paginación.

## Evidencias

29 capturas individuales y 4 mosaicos, generadas con fixtures. No se declara
integración real. Ver `INVENTARIO-EVIDENCIAS.md`, `MANIFIESTO.md` y
`CONTRATO-ADMIN.md`.
