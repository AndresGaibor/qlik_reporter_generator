# DES-UI-02 · Refinamiento de exportaciones y continuidad

## Cambios aplicados

- Formulario compacto: una sola región, sin descripción introductoria ni
  contenedores internos redundantes.
- CSV y Excel conservan distribuciones independientes; el máximo oculto ya no
  valida una configuración de un solo archivo.
- CSV único y Excel único no dependen del máximo de partes.
- Cambio CSV→Excel: si el total supera una hoja, se cambia a varios archivos y
  se explica el motivo; se conserva el máximo configurado.
- Advertencia CSV corregida con el máximo efectivo:
  - 8M / 1M → sin advertencia.
  - 8M / 2M → advertencia.
  - 1.284.500 / 1M → sin advertencia.
- Resumen oculto cuando la configuración es inválida; error asociado al campo y
  acción deshabilitada.
- Texto de Excel alineado a 1.048.575 registros por hoja con encabezados.
- Feedback «Descarga solicitada»; no afirma que la transferencia terminó.
- «Archivos existentes» separado de la configuración personalizada; incluye
  aviso de que no usa el máximo configurado.
- Preferencias separadas para CSV y Excel, expuestas también desde Descargas
  para usuarios operativos.
- Listado responsive: tarjetas hasta 1023 px y tabla desde 1024 px; acciones
  neutrales y nombres completos.
- Tabs de Descargas con ajuste multilínea en móvil.
- Detalle de fallo corregido y encabezado sin comprimir el nombre.

## Evidencias
- `01`–`05`: listado en 390, 320, 768, 1024 y 1440.
- `06`: detalle con nombre largo y configuración compacta.
- `09`: CSV 2.000.000 con advertencia correcta.
- `10`: Excel 1.000.000.
- `11`: Excel inválido, error y acción deshabilitada.
- `12`: preferencias operativas desde Descargas.

## Límites vigentes
- No existe progreso real de conversión ni preparaciones persistentes.
- El feedback es de solicitud; el navegador controla la transferencia.
- Las preferencias son locales al navegador; aún no están sincronizadas por
  cuenta.
- No se capturó el modal de ejecución aceptada porque el fixture de ejecución
  no completó el POST; se documenta como evidencia pendiente y no se fabricó.
