# Pendientes técnicos · DES-UI-02

| Hallazgo | Impacto UX | Prioridad | Evidencia | Limitación | Recomendación | Responsable |
| --- | --- | --- | --- | --- | --- | --- |
| Sin progreso real de conversión | El usuario no sabe cuántas partes faltan | P1 | `09`–`11` | El endpoint entrega streaming, no estado | API de preparaciones con estado y progreso | Backend/exportaciones |
| Sin preparaciones persistentes | Cambiar formato vuelve a generar | P2 | `09`, `10` | No hay idempotencia de preparación | Tabla ejecución+formato+distribución+máximo | Backend |
| Feedback solo de solicitud | No se confirma transferencia | P2 | `09` | El navegador controla la descarga | Eventos de descarga del navegador o enlace firmado | Frontend/backend |
| Preferencias locales | No viajan entre equipos | P2 | `12` | `localStorage` por navegador | Persistencia por usuario y cuenta | Backend/preferencias |
| Sin recuperación de enlaces expirados | Descarga fallida requiere repetir configuración | P2 | `11` | No hay endpoint de re-firma | Endpoint de recuperación firmado | Backend/GCS |
| Integridad CSV/XLSX | Riesgo de ceros iniciales, fechas y decimales | P1 | No verificado con datos reales | Fixtures no acreditan tipos | Pruebas por columna y preservar texto | Backend/exportaciones |
| Límite de columnas Excel | Una hoja no admite >16.384 columnas | P2 | No capturado | No se validó | Validar columnas antes de preparar y ofrecer CSV | Backend/exportaciones |
| Memoria y archivos grandes | Riesgo de timeouts o archivos enormes | P2 | No medido | No hay medición real | Streaming, límites y pruebas de carga | Backend |
| Confirmación de transferencia | No se puede afirmar «Descarga completada» | P2 | `09` | Sin señal del navegador | Medir solo cuando el navegador lo permita | Frontend |
| Modal de ejecución aceptada | Evidencia pendiente | P3 | No capturado | Fixture POST incompleto | Completar fixture y capturar | QA/UI |
| Explorador GCS | No auditado con datos reales | P3 | Sin captura | Fixture incompleto | Fixtures fieles al contrato | QA/backend |
