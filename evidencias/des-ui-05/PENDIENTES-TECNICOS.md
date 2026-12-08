# Pendientes técnicos · DES-UI-05

| Hallazgo | Impacto UX | Prioridad | Responsable |
| --- | --- | --- | --- |
| Contrato sin registros disponibles en `error_parcial` | La UI no puede mostrar una cantidad exacta descargable | P1 | Backend/contratos |
| Sin progreso persistente de conversión | No se puede mostrar «3 de 8 archivos» | P1 | Backend/exportaciones |
| Sin preparaciones recuperables | Repetir descarga vuelve a generar | P2 | Backend |
| Entrega por streaming | El cliente solo sabe que solicitó la descarga | P2 | Backend/frontend |
| Preferencias locales | No viajan entre equipos ni cuentas | P2 | Backend/preferencias |
| Integridad CSV/XLSX | Riesgo de ceros, fechas y decimales | P1 | Backend/exportaciones |
| Límite de columnas Excel | No se valida >16.384 columnas | P2 | Backend/exportaciones |
| Límite real del exportador CSV | La UI no conoce cotas del exportador | P2 | Backend |
| Límite de cantidad de archivos | No existe límite implementado; no hay discrepancia actual | P3 | Backend |
| Archivos grandes | Riesgo de timeout/memoria | P2 | Backend |
| Enlaces expirados | Requiere recuperación específica | P2 | Backend/GCS |
| Explorador GCS | Sin datos reales para auditar | P3 | QA/backend |
| Recorrido completo de ejecución | El fixture POST no completó la secuencia | P3 | QA/UI |

No se promete progreso, transferencia completada ni preparación persistente.
