# Pendientes técnicos · DES-UI-04

| Hallazgo | Impacto UX | Prioridad | Responsable |
| --- | --- | --- | --- |
| Sin progreso persistente de conversión | No se puede mostrar «3 de 8 archivos» | P1 | Backend/exportaciones |
| Sin preparaciones recuperables | Repetir descarga vuelve a generar | P2 | Backend |
| Entrega por streaming | El cliente solo sabe que solicitó la descarga | P2 | Backend/frontend |
| Preferencias locales | No viajan entre equipos ni cuentas | P2 | Backend/preferencias |
| Integridad CSV/XLSX | Riesgo de ceros, fechas y decimales | P1 | Backend/exportaciones |
| Límite de columnas Excel | No se valida >16.384 columnas | P2 | Backend/exportaciones |
| Límite real del exportador CSV | La UI no conoce cotas del exportador | P2 | Backend |
| Archivos grandes | Riesgo de timeout/memoria | P2 | Backend |
| Enlaces expirados | Requiere recuperación específica | P2 | Backend/GCS |
| Explorador GCS | Sin datos reales para auditar | P3 | QA/backend |
| Evidencia del flujo de ejecución | Fixture POST no completó la secuencia | P3 | QA/UI |

No se promete progreso, transferencia completada ni preparación persistente.
