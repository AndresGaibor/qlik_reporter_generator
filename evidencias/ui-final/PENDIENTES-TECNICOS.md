# Pendientes técnicos — hardening

Fuera del cierre visual UI-FINAL. No se modificaron backend, permisos, migraciones ni infraestructura. Ninguno de estos puntos debe interpretarse como resuelto por la aprobación de UI.

| Prioridad | Pendiente | Impacto | Evidencia / estado |
|---|---|---|---|
| Alta | Autorización GET/PUT y exposición de metadatos en endpoints administrativos | Un usuario sin rol podría intentar leer o modificar configuración si el servidor no impone autorización | Reportado; no certificado en esta entrega |
| Alta | Permisos de actualización y diagnóstico de integraciones | Acciones visibles podrían fallar o exponer datos según rol no verificado | Reportado; UI conserva contratos existentes |
| Alta | Consistencia entre eliminación de archivos GCS y estado de Descargas | El historial puede conservar o perder referencias de forma no verificada | Reportado; no se modificó backend |
| Media | Paginación remota y contador global en Administración | El contador actual corresponde al conjunto cargado; con paginación remota debe migrarse el contrato | Contador limitado explícitamente por el conjunto cargado |
| Media | Identidad y normalización de propietarios (correo vs nombre) | Nombres largos/correos pueden truncarse o no corresponder a identidad real | UI conserva `correo` del contrato; sin invención |
| Media | Progreso persistente de conversiones y recuperación de descargas | No existe contrato de porcentaje o reanudación; la UI no inventa progreso | Documentado; barra indeterminada en seguimiento |
| Media | Integridad CSV/XLSX y límites de Excel | Límite de 1.048.575 se valida en UI, pero la integridad final depende del backend | Validación UI cubierta; no hay prueba de archivo real |
| Media | Preferencias por cuenta | Actualmente se guardan en este navegador | Conservado por diseño actual |
| Media | Confirmación real de transferencia de descarga | El navegador controla la transferencia; la UI no promete finalización | Copy ajustado |
| Baja | Certificación de build contra backend real | Evidencia generada con fixture local | No certificado |

## Bloqueos de evidencia

- El fixture de seguimiento no contiene una descarga con ID `exec-1`; la pantalla muestra «No tienes acceso a los resultados» por ausencia de resumen de descarga, no por una prueba de autorización.
- El fixture no implementa ejecución real de reportes; se verificó confirmación y cableado hasta el hook existente.
- Configuración se revisó contra respuestas de fixture; guardado/persistencia real no se certifica.
