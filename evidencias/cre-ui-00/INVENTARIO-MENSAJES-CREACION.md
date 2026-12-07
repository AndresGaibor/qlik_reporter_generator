# Inventario de mensajes · Creación de reportes

No se reescribieron mensajes. Se transcriben los textos reales encontrados.

## Entrada y contexto

| Texto | Componente | Condición | Origen |
| --- | --- | --- | --- |
| `Crear reporte` | Botón de encabezado y vacío del listado | Siempre | `barra-filtros-reportes.tsx`, `lista-reportes.tsx` |
| `Crear reporte` | Título del modal | Sin éxito | `modal-crear-reporte-desde-plantilla.tsx` |
| `Crea un reporte a partir de una plantilla de Dataflow disponible en Qlik Cloud.` | Descripción del modal | Sin éxito | ídem |
| `ENTORNO ACTIVO` | Etiqueta visual del bloque de contexto | Siempre | ídem |
| `Sin entorno activo` | Bloque de contexto | Sin tenant | ídem |
| `No hay un entorno activo` | Título del aviso | Sin tenant | ídem |
| `Activa un entorno de Qlik Cloud para consultar sus plantillas y crear reportes.` | Descripción del aviso | Sin tenant | ídem |
| `No hay un entorno activo. Activa un entorno de Qlik Cloud.` | Error de envío | Sin tenant/host al enviar | ídem |

## Plantillas

| Texto | Componente | Condición | Origen |
| --- | --- | --- | --- |
| `Plantilla de Dataflow` | Etiqueta del selector | Siempre | ídem |
| `Selecciona una plantilla` | Placeholder | Sin selección | ídem |
| `Buscar por nombre…` | Placeholder de búsqueda | Selector abierto | ídem |
| `No encontramos una plantilla con ese nombre.` | Vacío del selector | Búsqueda sin coincidencias | ídem |
| `Selecciona la plantilla que utilizarás como punto de partida.` | Ayuda | Siempre | ídem |
| `La plantilla seleccionada ya no está disponible. Selecciona una nueva.` | Aviso | Lista refrescada sin la selección | ídem |
| `Consultando plantillas de Dataflow…` | Estado de carga | GET de plantillas en curso | ídem |
| `No se pudieron consultar las plantillas` | Título de error | GET falla | ídem |
| `Tu sesión expiró. Vuelve a iniciar sesión para consultar las plantillas.` | Error de consulta | 401 | ídem |
| `No tienes permisos para consultar las plantillas de este entorno.` | Error de consulta | 403 | ídem |
| `No pudimos consultar las plantillas de Dataflow para este entorno. Revisa tu conexión e inténtalo nuevamente.` | Error de consulta | Otros fallos | ídem |
| `No hay plantillas disponibles` | Título de vacío | Lista vacía | ídem |
| `No encontramos plantillas de Dataflow disponibles para este entorno.` | Descripción de vacío | Lista vacía | ídem |
| `Revisa las plantillas de Dataflow configuradas para este entorno en Configuración.` | Ayuda de vacío | Lista vacía + puede configurar | ídem |
| `Contacta al administrador para revisar las plantillas configuradas y tus permisos de acceso.` | Ayuda de vacío | Lista vacía sin configuración | ídem |

## Nombre y validación

| Texto | Componente | Condición | Origen |
| --- | --- | --- | --- |
| `Nombre del reporte` | Etiqueta | Siempre | ídem |
| `Ej. Consolidado de ventas diciembre` | Placeholder | Nombre vacío | ídem |
| `{n}/255` | Contador | Siempre | ídem |
| `Obligatorio, máximo 255 caracteres.` | Texto solo accesible | Siempre | ídem |
| `El nombre es obligatorio.` | Error | Vacío tras blur/envío | ídem |
| `El nombre no puede superar los 255 caracteres.` | Error | Nombre >255 | ídem |
| `¿Qué sucederá después?` | Título informativo | Formulario válido | ídem |
| `Se creará una copia independiente de la plantilla y se abrirá el editor de Qlik Cloud. La plantilla original no será modificada.` | Texto informativo | Formulario válido | ídem |

## Envío y resultado

| Texto | Componente | Condición | Origen |
| --- | --- | --- | --- |
| `Cancelar` | Botón | Siempre | ídem |
| `Crear y editar en Qlik` | Botón primario | Formulario válido | ídem |
| `Creando reporte…` | Botón/estado | POST en curso | ídem |
| `No se pudo crear el reporte` | Título de error | Error de creación | ídem |
| `Selecciona una plantilla de Dataflow válida.` | Error | Envío sin plantilla | ídem |
| `No hay una plantilla de Dataflow configurada para este entorno.` | Error | Código `SIN_DATAFLOW_BASE` | ídem |
| `La plantilla seleccionada ya no está disponible en este entorno. Actualiza la lista y selecciona otra.` | Error | Código `DATAFLOW_BASE_NO_DISPONIBLE_EN_TENANT` | ídem |
| `No se pudo crear el reporte. Inténtalo nuevamente.` | Error genérico | Error no tipado | ídem |
| `No pudimos confirmar la creación del reporte` | Título de resultado incierto | 504/estado 0 | ídem |
| `No pudimos confirmar si el reporte fue creado. Actualiza el listado antes de volver a intentarlo.` | Descripción de resultado incierto | 504/estado 0 | ídem |
| `Actualizar reportes` | Acción | Resultado incierto | ídem |
| `Reporte creado correctamente` | Título de éxito | POST 201 y sin ventana disponible | ídem |
| `Tu nueva copia está disponible en Qlik Cloud.` | Descripción de éxito | Éxito | ídem |
| `Cerrar` | Botón | Éxito / estados sin formulario | ídem |
| `Abrir en Qlik` | Botón | Éxito con fallback | ídem |
| `El navegador bloqueó la ventana del editor. Puedes abrirlo manualmente.` | Aviso de éxito | Popup bloqueado | ídem |
| `La ventana del editor se cerró durante la creación. Puedes abrirlo manualmente.` | Aviso de éxito | Popup cerrado | ídem |
| `El reporte se creó, pero no pudimos abrir el editor automáticamente.` | Aviso de éxito | Error al navegar popup | ídem |
| `Reporte «{nombre}» creado` | Toast del listado | `onCreado` | `pagina-reportes.tsx` |

## Mensajes no presentes

- No hay confirmación previa adicional a la creación.
- No hay mensaje de duplicado.
- No hay tooltips propios en este modal.
- No hay mensajes de campos, filtros, parámetros o estimaciones porque no existen en el flujo.
