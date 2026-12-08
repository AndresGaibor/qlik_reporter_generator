# DES-UI-01 · Descargas y exportación configurable

## Implementado

- Listado de Descargas: tabla semántica en escritorio y tarjetas compactas en
  móvil; nombres completos, estado, fecha, ejecuciones y acción principal.
- Pestañas con ajuste multilínea a 320 px.
- Detalle: encabezado sin comprimir el nombre; acciones de navegación y
  compartición separadas de los formatos.
- Fallo de ejecución: se presenta «No se pudo completar el reporte», con motivo
  seguro y sin métricas falsas ni mensajes de éxito.
- Ejecución activa: «Procesando datos» / «Preparando archivos», sin repetir
  «En procesamiento» ni anunciar cada actualización.
- Ejecución aceptada: diálogo «Ejecución iniciada» con nombre y «Ver progreso»;
  no redirige automáticamente.
- Compartir resultados: título propio y explicación de alcance.
- Exportación: CSV/Excel, un archivo o varios, máximo configurable, resumen de
  archivos previstos y formatos con descripciones.
- Excel: límite 1.048.575 registros por archivo, validación local y backend;
  descarga directa XLSX para un solo archivo.
- CSV: un solo archivo o ZIP por partes; aviso cuando supera el límite de Excel.
- Backend: `maximoRegistros` en ZIP y XLSX; particionado y libro Excel reciben el
  límite; los encabezados no se cuentan como registros de negocio.
- Preferencias: lectura/escritura local al dispositivo y panel en Configuración
  para administradores. La descarga concreta puede modificarse sin guardar.

## Limitaciones

- No hay progreso real de conversión ni estado persistente por preparación.
- Las descargas se inician mediante streaming; el navegador controla la
  transferencia y no se puede confirmar «descarga completada».
- Las preferencias son locales al dispositivo; no están asociadas a la cuenta.
- El panel de preferencias se muestra en Configuración administrativa; no hay
  ruta personal para usuarios no administradores.
- La recuperación de enlaces expirados depende de los endpoints existentes.
- El explorador GCS no se validó con datos reales.

## Recorrido

```mermaid
flowchart LR
  A[Ejecutar reporte] --> B[Confirmación]
  B --> C[Solicitud aceptada]
  C --> D[Ejecución iniciada / Ver progreso]
  D --> E[Procesando datos]
  E --> F[Preparando archivos]
  F --> G[Resultado disponible]
  G --> H[Configurar formato y distribución]
  H --> I[Preparar descarga]
  I --> J[Descarga iniciada]
  I --> K[Error de preparación]
  K --> H
```
