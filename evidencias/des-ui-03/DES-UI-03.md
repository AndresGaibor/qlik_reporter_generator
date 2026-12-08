# DES-UI-03 · Cierre visual y operativo de Descargas

## Implementado

- Listado responsive con tarjetas hasta 1023 px y tabla desde 1024 px.
- Pestañas «Mis ejecuciones» y «Compartidas conmigo»; etiqueta «Última ejecución».
- Subtítulo redundante de Descargas eliminado.
- Estado bajo el nombre en pantallas estrechas; acciones neutrales y sin partirse.
- Configuración compacta con cantidades rápidas neutras y entrada manual.
- Advertencia CSV basada en el máximo efectivo por archivo.
- Excel único bloqueado cuando el total supera una hoja o es desconocido, con
  explicación junto a la opción.
- Resumen oculto si la configuración es inválida; singular/plural corregidos.
- Resultados incompletos advertidos antes de la configuración de descarga.
- «Archivos existentes» separado; «Descargar existentes (.zip)» aclara que no
  usa la configuración anterior.
- Preferencias en diálogo accesible desde el encabezado; CSV y Excel separados.
- Mensajes de preferencias: cambios pendientes, guardado y error de almacenamiento.
- Fallo de ejecución sin duplicar «Estado: fallida»; Volver al reporte respeta
  `puedeVerReporte`.
- Terminología normalización reemplazada en mensajes visibles.
- «Descarga solicitada» en lugar de prometer transferencia iniciada.

## Evidencias
- `01`–`04`: 390, 320, 768 y 1440.
- `11`: 1024 con tabla y acciones visibles.
- `05`, `12`: detalle de escritorio y móvil.
- `06`: preferencias en diálogo con CSV/Excel independientes.
- `07`: CSV personalizado con advertencia correcta.
- `08`: Excel inválido con acción deshabilitada.
- `09`: resultados incompletos.
- `10`: ejecución fallida sin duplicar el estado.

## Límites
- No hay progreso persistente de conversión.
- No se pudo capturar el flujo de ejecución aceptada porque el fixture POST no
  abrió la confirmación; se documenta y no se inventa.
- Las preferencias son locales al navegador.
- El explorador GCS no se validó con datos reales.
