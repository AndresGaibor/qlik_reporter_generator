# DES-UI-05 · Cierre visual de Descargas y preferencias

## Implementado

- «Configurar descarga» sustituye a «Cambiar formato» y mantiene cerrada la
  configuración por defecto.
- Formulario simplificado: casilla «Guardar como mi preferencia», Cancelar y
  Aplicar. Ninguna acción inicia una descarga.
- Aplicar actualiza solo la descarga actual; si la casilla está marcada, también
  persiste la preferencia. Cancelar conserva la configuración aplicada.
- Preferencias separadas: «Formato predeterminado» y «Configuración a editar»
  (CSV/Excel) son controles independientes. Editar Excel no cambia el formato
  predeterminado ni la configuración CSV.
- Los valores de cada formato se conservan; un campo oculto inválido no bloquea
  el guardado y se conserva el último valor válido guardado.
- Jerarquía del detalle: un solo badge verde («Archivos disponibles»), resumen
  con menor protagonismo y total de registros fuera del encabezado de archivos.
- Sección «Archivos originales» con cantidad y tamaño; listas extensas
  plegables desde 9 archivos.
- Resultados parciales: no se usa el total de la ejecución como cantidad
  descargable, no se muestra un número exacto de archivos resultantes y la
  acción principal es «Descargar resultados disponibles».
- Feedback «Descarga solicitada.» temporal (4 s), sin modal ni promesa de
  transferencia.
- Ejecución fallida con icono discreto y acciones «Volver al reporte» /
  «Volver a Descargas».
- Móvil: selector de sección en lugar de pestañas por debajo de 640 px; las
  pestañas se mantienen en escritorio.
- Se pasa `motivoDetencion` al estado del seguimiento para mostrar «Cancelada»
  cuando corresponde.
- Revisión de límites: el frontend y el backend comparten 1.048.575 registros
  para Excel y 1.000.000 por archivo como predeterminado CSV. No existía un
  límite de cantidad de archivos que se haya eliminado; tampoco se añadió uno.

## Evidencias

22 imágenes nuevas en `evidencias/des-ui-05`, renderizadas con WebKit headless
sobre el fixture local y verificadas por estado antes de capturar (doble captura
para evitar frames atrasados). Incluyen:

- Descarga directa CSV único y por partes, Excel por partes.
- Configuración desplegada, aplicar, aplicar + guardar, cancelar.
- Preferencia Excel incompatible con 1.284.500 registros.
- Preferencias con CSV predeterminado mientras se edita Excel.
- Resultados parciales y detalle móvil 390.
- Listado 320 con selector de sección.
- Feedback temporal de solicitud.
- Preferencias para usuario operativo.
- Seguimiento: En espera, Procesando datos, Preparando archivos, Cancelación
  solicitada, Cancelada, Completada y Fallida.

Las capturas 03, 04 y 05 de DES-UI-04 quedan superadas por esta entrega.

## Pruebas ejecutadas

- `tsc --noEmit`: OK.
- Suite frontend completa: 63 archivos, 308 pruebas, 0 fallos.
- Pruebas de Descargas: 8 archivos, 46 pruebas, 0 fallos.
- `biome check` sobre Descargas y seguimiento: OK.
- `vite build` de producción: OK.

Cobertura añadida: independencia de preferencias, campos ocultos que no bloquean,
aplicar/guardar/cancelar sin descargar, feedback temporal, resultados parciales
sin cantidades ficticias y estados de seguimiento.

## Límites

- El fixture POST de ejecución sigue sin completar la secuencia real; los
  estados de seguimiento se renderizaron de forma aislada, no como recorrido
  continuo.
- El contrato no expone registros realmente disponibles en `error_parcial`; la
  UI muestra la cantidad como desconocida.
- No hay progreso persistente de conversión ni confirmación de transferencia.
- Las preferencias son locales al navegador.
