# CRE-UI-00 · Levantamiento visual de creación de reportes

## Estado

- Fase de levantamiento. **No se rediseñó ni se modificó código de producto.**
- Commit de referencia: `7f94a64`.
- Datos y respuestas: fixtures interceptados; no se hicieron llamadas reales a Qlik, BigQuery o GCS.
- Navegador de evidencias: WebKit headless. Chromium no está disponible en este host.

## Flujo real encontrado

1. En `/reportes`, pulsar **Crear reporte**.
2. Se abre un modal único. No hay asistente por pasos.
3. El entorno activo se muestra en el bloque **ENTORNO ACTIVO**. No existe selector de espacio dentro del modal; el espacio se deriva del Dataflow clonado y del entorno activo de la sesión.
4. Seleccionar una plantilla de Dataflow en un selector buscable. Si solo hay una, se autoselecciona.
5. Revisar o editar el **Nombre del reporte**. Se sugiere «Copia de …» al seleccionar.
6. **Crear y editar en Qlik**: clona la plantilla, crea una copia independiente y abre el editor de Qlik en una ventana nueva.
7. Si la ventana se bloquea o se cierra, se muestra una vista de éxito con la acción **Abrir en Qlik**. Al crearse, el listado se invalida, se muestra el toast «Reporte … creado» y se cierra el modal cuando la ventana se abre correctamente.

No existen en este flujo: selector de espacio, descripción, campos, filtros, parámetros, preflight, estimación de costo, confirmación previa adicional ni comparación de duplicados.

## Capturas

- 20 capturas de estados del flujo.
- 5 capturas adicionales de resolución (1920×1080, 1440×900, 1366×768, 768×1024, 390×844, 320×780; la de 1440 es `00-estado-inicial-1440x900.png`).
- 3 mosaicos por etapa.
- Ver `MANIFIESTO-EVIDENCIAS.md` para dimensiones, escenario y SHA-256.
- Todas las imágenes fueron validadas contra el DOM (`modal` presente, textos esperados) y por muestreo de píxeles (sin capturas vacías, transparentes ni duplicadas).

## Decisiones relevantes observadas

- El usuario no elige espacio en el modal: usa el entorno activo del encabezado.
- La plantilla determina la copia; no se puede cambiar de plantilla una vez creada la copia.
- El nombre es obligatorio y limitado a 255 caracteres; el submit permanece deshabilitado hasta que plantilla y nombre sean válidos.
- La creación es inmediata: no hay una confirmación adicional entre el botón y la clonación.
- No se detectan duplicados por nombre; dos reportes podrían compartir nombre.
- La ventana del editor se abre antes de la petición y se cierra si la creación falla.
- Si la respuesta es ambigua (504), el modal conserva el formulario y pide actualizar el listado antes de reintentar. No ofrece reintento ciego.

## Hallazgos de UI/UX (sin corregir en esta fase)

1. **320 px:** la barra de acciones del modal (`Cancelar` + `Crear y editar en Qlik`) se comprime y el texto del botón principal se recorta. A 390 px el texto se parte en dos líneas; a 320 px no cabe de forma legible.
2. **Sin selector de espacio:** el entorno se muestra como dato, pero no se puede cambiar desde el modal; hay que cerrar y usar el encabezado. No es un defecto funcional, pero sí una dependencia de contexto no explicada.
3. **Sin confirmación de duplicado:** no se advierte si ya existe un reporte con el mismo nombre. La creación procede.
4. **Sin permiso explícito de creación en UI:** el botón Crear reporte se muestra también a perfiles no administradores; el backend puede responder 403, que aparece como error dentro del modal. No se cambió esta política.
5. **Sin descripción/campos/filtros/parámetros/estimación:** no forman parte del producto actual; no se inventaron.
6. **Error de creación genérico:** un 500 muestra «El servidor tuvo un problema. Por favor intenta más tarde.», sin causa operativa.
7. **Éxito con ventana bloqueada:** el modal pasa a una vista de confirmación; es un estado real y útil, no un fallo.
8. **Búsqueda de plantillas local:** el selector filtra en cliente; no hay búsqueda de Dataflows en servidor.

## Inventarios anexos

- `FLUJO-ACTUAL.md`
- `INVENTARIO-DECISIONES.md`
- `INVENTARIO-MENSAJES-CREACION.md`
- `INVENTARIO-ESTADOS.md`
- `MATRIZ-PERMISOS.md`
- `MANIFIESTO-EVIDENCIAS.md`

## Límites

- No se probó OAuth real ni la apertura efectiva del editor en Qlik Cloud.
- No se dispone de Chromium en el host; las capturas son WebKit.
- Los fixtures representan datos controlados; no son datos productivos.
- El comportamiento de una ventana emergente real del navegador no se fuerza en todas las capturas: cuando se simuló el bloqueo se usó el flujo real de fallback del componente.
- La ausencia de espacio/entorno se representa con una sesión sin tenants; no se modificó la sesión real.
