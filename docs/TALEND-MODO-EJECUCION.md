# Modos de ejecución de Talend

## Estado actual: Qlik Automate

Es el modo predeterminado de todos los tenants. Usa el worker personal, la
automatización base y la conexión de Talend configurada en Qlik Automate con su
Personal Access Token. No requiere Client ID ni Client Secret de Talend.

Si Qlik Automate devuelve `401 Invalid token`, el administrador debe verificar o
actualizar el Personal Access Token en la conexión de Qlik Automate. El sistema
no modifica esa conexión ni intenta renovar el token personal.

## Modo preparado: Talend API

La arquitectura incluye:

- `PuertoEjecutorReporte` con implementaciones para Qlik Automate y Talend API.
- Cliente de Talend Processing API (`POST /processing/executions` y consulta por
  `executionId`).
- Proveedor de tokens de Service Account con caché aislada por tenant,
  renovación por `expires_in`, timeout y clasificación de errores.
- Campo `modo_ejecucion` por tenant y por ejecución.

Este modo permanece deshabilitado. Activarlo requiere una validación funcional
real contra Talend Cloud (token, permisos `TMC_OPERATOR`, acceso a la tarea y
parámetros del Job). Mientras esa validación no exista, el backend rechaza
`talend_api` y conserva Qlik Automate para no arriesgar la demo.

## Activación futura

1. Configurar Client ID, Client Secret y Task ID en Administración → Talend.
2. Verificar el token y el acceso a la tarea con una Service Account real.
3. Ejecutar una prueba funcional controlada y comparar resultados.
4. Habilitar el modo directo en el tenant solo después de esa validación.

No se realiza fallback automático entre ejecutores: un resultado de despacho
desconocido se reconcilia con el ejecutor original para evitar Jobs duplicados.
