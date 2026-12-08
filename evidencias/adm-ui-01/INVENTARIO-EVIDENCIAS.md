# Inventario de evidencias · ADM-UI-01

Todas las capturas usan fixtures. No acreditan integración real con Qlik
Cloud. Dimensiones y SHA-256 están en `MANIFIESTO.json`, generado después de
los mosaicos.

## Cierre de Gestión de acceso

| Archivo | Escenario |
| --- | --- |
| `01-gestion-acceso-bloqueo-403-1440x900.png` | 403, error junto al pie, sin Guardar, solo Cerrar |
| `02-gestion-acceso-propietario-organizacion-1366x768.png` | Organización con propietario no editable |
| `03-gestion-acceso-confirmacion-organizacion-1366x768.png` | Confirmación con sustitución de 2 accesos |
| `04-seguimiento-sin-acceso-1440x900.png` | Reporte completado, sin acceso, sin métricas técnicas |

## Administración

| Archivo | Escenario |
| --- | --- |
| `05-administracion-1366x768.png` | Tabla inicial a 1366 |
| `06-administracion-1440x900.png` | Tabla inicial a 1440 |
| `07-administracion-1920x1080.png` | Tabla inicial a 1920 (1920 × 1080 reales) |
| `08-administracion-carga-1366x768.png` | Carga con estructura y skeleton |
| `09-administracion-busqueda-reporte-1440x900.png` | Búsqueda por reporte |
| `10-administracion-busqueda-usuario-1440x900.png` | Búsqueda por usuario/correo |
| `11-administracion-filtro-activas-1440x900.png` | Filtro de activas |
| `12-administracion-filtro-fallidas-1440x900.png` | Filtro de fallidas |
| `13-administracion-filtro-combinado-1440x900.png` | Búsqueda + estado |
| `14-administracion-orden-antiguas-1440x900.png` | Orden más antiguas |
| `15-administracion-paginacion-1440x900.png` | Página 2, 26–34 de 34 |
| `16-administracion-sin-datos-1440x900.png` | Conjunto vacío |
| `17-administracion-sin-coincidencias-1440x900.png` | Filtros sin coincidencias |
| `18-administracion-error-1440x900.png` | Error de consulta |
| `19-administracion-detalle-ejecucion-1440x900.png` | Detalle desde Admin con ruta de Administración |
| `20-administracion-regreso-contexto-1440x900.png` | Regreso con búsqueda y estado conservados |
| `28-administracion-detalle-activa-1440x900.png` | Ejecución activa, estado único |
| `29-administracion-detalle-fallida-1440x900.png` | Ejecución fallida, regreso a Administración |

## Explorador

| Archivo | Escenario |
| --- | --- |
| `21-explorador-mi-carpeta-1440x900.png` | Mi carpeta con carpetas y archivos |
| `22-explorador-eliminar-confirmacion-1440x900.png` | Confirmación de eliminación |
| `23-explorador-organizacion-1440x900.png` | Almacenamiento de la organización |
| `24-explorador-carpeta-anidada-1440x900.png` | Carpeta anidada y descarga ZIP |
| `25-explorador-vacio-1440x900.png` | Carpeta vacía |
| `26-explorador-error-1440x900.png` | Error técnico actual |
| `27-explorador-denegado-1440x900.png` | Acceso denegado actual |

## Mosaicos

- `mosaico-administracion-tabla.png`: 1366, 1440, 1920 y detalles.
- `mosaico-administracion-busqueda.png`: búsqueda, filtros, orden, paginación y estados.
- `mosaico-cierre-acceso.png`: cierre de Gestión de acceso.
- `mosaico-explorador.png`: superficies y estados del Explorador.

## Cobertura

- 1366 × 768: tabla inicial y carga.
- 1440 × 900: búsqueda, filtros, orden, paginación, estados, detalle y
  explorador.
- 1920 × 1080: tabla inicial real.
- No se repitieron capturas de módulos aprobados.
- No se usaron capturas antiguas para acreditar los cambios nuevos.
