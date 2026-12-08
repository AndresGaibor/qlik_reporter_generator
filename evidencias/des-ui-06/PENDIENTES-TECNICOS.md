# Pendientes técnicos · DES-UI-06

| Hallazgo | Impacto UX | Prioridad | Responsable |
| --- | --- | --- | --- |
| Sin registros disponibles en `error_parcial` | La UI no puede confirmar cantidad descargable | P1 | Backend/contratos |
| Sin progreso persistente de conversión | No se puede mostrar avance real | P1 | Backend/exportaciones |
| Sin preparaciones recuperables | Repetir descarga vuelve a generar | P2 | Backend |
| Entrega por streaming | Solo se conoce la solicitud, no la transferencia | P2 | Backend/frontend |
| Preferencias locales | No viajan entre equipos ni cuentas | P2 | Backend/preferencias |
| Integridad CSV/XLSX | Riesgo de ceros, fechas y decimales | P1 | Backend/exportaciones |
| Límite de columnas Excel | No se valida >16.384 columnas | P2 | Backend/exportaciones |
| Límite real del exportador CSV | La UI no conoce cotas del exportador | P2 | Backend |
| Archivos grandes | Riesgo de timeout/memoria | P2 | Backend |
| Enlaces expirados | Requiere recuperación específica | P2 | Backend/GCS |
| Explorador GCS | Sin datos reales para auditar | P3 | QA/backend |
| Recorrido completo de ejecución | El fixture POST no completó la secuencia | P3 | QA/UI |

No se promete progreso, transferencia completada ni preparación persistente.
