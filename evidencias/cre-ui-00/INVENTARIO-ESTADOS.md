# Inventario de estados observados

| Estado | Evidencia | Resultado |
| --- | --- | --- |
| Inicial | `00-estado-inicial-1440x900.png` | Modal, selector vacío, submit deshabilitado |
| Selector abierto | `01-selector-plantillas-1440x900.png` | Búsqueda y tres opciones |
| Selector sin coincidencias | `02-selector-sin-resultados-1440x900.png` | «No se encontraron coincidencias…» |
| Plantilla seleccionada | `03-seleccion-completada-1440x900.png` | Nombre sugerido, formulario válido |
| Nombre obligatorio | `04-validacion-nombre-obligatorio-1440x900.png` | Error inline |
| Nombre >255 | `05-validacion-nombre-largo-1440x900.png` | Error inline |
| Formulario completo | `06-formulario-completo-1440x900.png` | Submit habilitado |
| Creación en curso | `07-creacion-en-curso-1440x900.png` | Botón «Creando reporte…» |
| Creación correcta | `08-creacion-correcta-1440x900.png` | Vista de éxito |
| Error de creación | `09-error-creacion-1440x900.png` | Error dentro del modal |
| Plantilla no disponible | `10-plantilla-no-disponible-1440x900.png` | Error 404 de plantilla |
| Resultado desconocido | `11-resultado-desconocido-1440x900.png` | Aviso y actualización del listado |
| Sin permisos | `12-sin-permisos-1440x900.png` | Error 403 |
| Sin plantillas | `13-sin-plantillas-1440x900.png` | Vacío accionable |
| Cargando plantillas | `14-cargando-plantillas-1440x900.png` | Skeletons y texto de carga |
| Error de plantillas | `15-error-plantillas-1440x900.png` | Error + Reintentar |
| Una plantilla | `16-una-plantilla-prefill-1440x900.png` | Autoselección y nombre sugerido |
| Opciones largas | `17-opciones-largas-1440x900.png` | Lista con nombres largos |
| Sin entorno | `18-sin-entorno-1440x900.png` | Creación bloqueada |
| Cancelación | `19-cancelacion-formulario-1440x900.png` | Modal cerrado, listado intacto |
| Resoluciones | `20`–`24` | Layout a 1920, 1366, 768, 390 y 320 |

## Estados no soportados por el flujo actual

- Selector de espacio dentro del modal.
- Descripción, campos, filtros, parámetros y estimación de costo.
- Confirmación adicional o comparación de duplicados.
- Preflight de compatibilidad antes de crear.
- Reintento automático de una creación ambigua.
