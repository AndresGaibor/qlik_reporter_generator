# Inventario de decisiones · Creación

| Decisión | Información necesaria | ¿Obligatoria? | Predeterminado | Error posible | Dependencias | Corrección posterior |
| --- | --- | --- | --- | --- | --- | --- |
| Entorno activo | Organización/tenant y host | Sí | Sesión activa | Sin entorno | Determina plantillas y destino | Cambiar en encabezado y reabrir |
| Plantilla de Dataflow | Nombre de la plantilla y entorno | Sí | Ninguna; si solo hay una se autoselecciona | Plantilla no disponible | Define espacio, descripción y contenido de la copia | Cerrar y crear otra copia |
| Nombre | Nombre de la copia | Sí, 1–255 | «Copia de …» al seleccionar | Vacío o >255 | Depende de plantilla/autoselección | Editar antes de crear; después, en Qlik |
| Búsqueda de plantilla | Texto libre | No | Vacío | Sin coincidencias | Filtra localmente | Borrar búsqueda |
| Crear | Confirmación implícita del formulario | Sí | — | Error de red/proveedor/permiso | Requiere plantilla y nombre válidos | Reintentar solo tras confirmar estado |
| Cancelar | — | No | — | — | — | Reabrir y repetir |

## Consecuencias

- Elegir la plantilla incorrecta crea una copia del Dataflow equivocado; no hay edición de plantilla en este flujo.
- Cambiar el nombre después de crear no está cubierto por esta aplicación; se abre el editor de Qlik.
- No existe detección de duplicados; el nombre no es una clave única.
- Si el usuario no tiene permiso de creación, el formulario se completa y el error aparece al enviar; no se oculta el botón.
- El espacio no se elige: se hereda de la plantilla/tenant.
