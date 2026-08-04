# Estimación de costo en reportes

## Objetivo

Mostrar una estimación actual de los datos procesados y del costo de BigQuery tanto al crear un reporte como en el detalle de un reporte guardado, sin ejecutar el reporte, reservar presupuesto ni crear archivos.

## Diseño

La API expondrá `POST /api/reportes/estimar` con la misma entrada validada usada para guardar reportes. El servicio volverá a comprobar que la fuente y las columnas sean visibles para el usuario, construirá la consulta parametrizada con el rango seleccionado y ejecutará un `dry-run` de BigQuery. La respuesta tendrá `bytesEstimados` y `costoMicros` como cadenas decimales para mantener precisión exacta.

La construcción SQL se extraerá a una función compartida por la ejecución de reportes guardados y la estimación de definiciones todavía no persistidas. El precio por TB será la misma configuración usada por `ServicioEjecuciones`; el cálculo reutilizará `calcularCostoMicros`.

## Experiencia de usuario

En Nuevo reporte, la estimación aparecerá en el resumen lateral cuando fuente, al menos una columna y rango válido estén completos. Los cambios se agruparán con un debounce para evitar solicitudes repetidas mientras se edita. Durante la consulta se mostrará un estado de cálculo; ante un error, el formulario seguirá siendo utilizable y mostrará un mensaje local con opción de reintentar.

En Detalle del reporte, la estimación actual se solicitará al cargar usando la definición guardada. Se mostrará separada de la última ejecución para dejar claro que representa la consulta actual y no un costo histórico. La última ejecución conservará sus métricas registradas al momento de ejecutarla.

## Seguridad y consistencia

La estimación exige sesión válida y aplica las mismas reglas de autorización que crear o actualizar. No persiste datos, no genera una ejecución, no reserva presupuesto y no altera GCS. El costo es informativo y puede cambiar si cambian los datos, precios o metadatos antes de ejecutar.

## Pruebas

Se cubrirán: autorización y consulta construida en el servicio; contrato HTTP; ausencia de efectos de reserva; renderizado del costo en creación y detalle; estados incompleto, cargando y error; formato exacto de bytes y costo. Finalmente se ejecutarán tests focalizados, typecheck y `bun run check`.
