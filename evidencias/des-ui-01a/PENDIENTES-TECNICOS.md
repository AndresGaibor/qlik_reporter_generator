# Pendientes técnicos

## Progreso de conversión
- Hallazgo: la UI inicia el streaming del ZIP/XLSX/CSV; no recibe eventos de
  archivos preparados, registros procesados ni empaquetado.
- Impacto: no se puede mostrar «3 de 8 archivos preparados» ni distinguir una
  conversión prolongada de una descarga lenta.
- Prioridad: P1 para la promesa de seguimiento.
- Evidencia: `01`–`06`; `FormatosDescarga` usa enlaces directos.
- Limitación: el contrato actual no expone un id de preparación.
- Recomendación: API de preparaciones con estado, progreso por partes y URL de
  descarga cuando esté lista; agente backend/exportaciones.

## Persistencia de preferencias
- Hallazgo: se guardan en `localStorage` (`qlik.descargas.preferencias.v1`).
- Impacto: no viajan entre equipos; Configuración solo es visible para admin.
- Prioridad: P2.
- Evidencia: `PanelPreferenciasDescarga` y `preferencias-descarga.ts`.
- Recomendación: almacenar por usuario en backend y exponer ruta personal.
  Agente backend/preferencias.

## Estados de formato
- Hallazgo: no existe caché ni reutilización de una preparación por ejecución,
  formato, distribución y encabezados.
- Impacto: cada descarga vuelve a generar el archivo.
- Prioridad: P2.
- Recomendación: tabla de preparaciones con clave
  ejecución+formato+distribución+máximo y caducidad. Agente backend/exportaciones.

## Límites del exportador
- Hallazgo: CSV único se transmite completo; particionado CSV y XLSX respetan
  el máximo solicitado. Excel directo exige total conocido y un solo archivo.
- Impacto: si el total es desconocido no se ofrece Excel único; ZIP puede
  contener varios XLSX.
- Prioridad: P2.
- Evidencia: `05`, `06`; pruebas `generar-xlsx-descarga.test.ts`.
- Recomendación: exponer total fiable antes de la descarga y estado de
  preparación. Agente backend/exportaciones.

## Integridad de datos
- Hallazgo: el particionado conserva encabezados y cuenta registros lógicos;
  no se verificó una muestra real de ceros iniciales, fechas, decimales,
  Unicode, saltos de línea y nulos.
- Impacto: riesgo de abrir en Excel con pérdida de formato.
- Prioridad: P1 para exportaciones financieras.
- Recomendación: pruebas de contrato con CSV real y tipos por columna; no
  convertir identificadores a número. Agente backend/exportaciones.

## Explorador y enlaces
- Hallazgo: el explorador no se pudo validar con datos reales; no se añadió
  recuperación de enlace expirado.
- Prioridad: P3.
- Recomendación: fixtures GCS y ruta de re-firma. Agente backend/GCS.

## Evidencias
- No se capturó una conversión real a Excel/CSV con progreso porque no existe
  contrato de preparación; las capturas muestran la configuración y validación,
  no una conversión inventada.

## Evidencias de preferencias
- La captura de Configuración no se pudo completar porque el fixture de
  administración no implementa todos los endpoints de esa página. El componente
  existe y compila; no se presenta una captura inventada.
