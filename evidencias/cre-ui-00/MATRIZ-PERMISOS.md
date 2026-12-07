# Matriz de permisos · Creación

| Perfil | Ve Crear reporte | Consulta plantillas | Crea copia | Nota de configuración de plantillas | Comportamiento sin entorno |
| --- | --- | --- | --- | --- | --- |
| Administrador | Sí | Sí | Backend decide; sin gate UI adicional | Sí | Modal bloqueado |
| Administrador en modo usuario final | Sí | Sí | Backend decide; no se recomienda asumir permiso | No | Modal bloqueado |
| Usuario operativo | Sí | Sí | Backend decide; puede recibir 403 | No | Modal bloqueado |
| Compartido/operativo | Sí | Sí | Backend decide; puede recibir 403 | No | Modal bloqueado |
| Sin tenant | Sí (listado) | No hay plantillas | No | No | «No hay un entorno activo» |

## Observaciones de seguridad

- No se mostraron credenciales, conexiones ni espacios de otros tenants.
- Las plantillas se resuelven con el tenant activo y Qlik valida que el Dataflow exista en ese entorno.
- El botón no está oculto por rol; la autorización efectiva es del backend.
- No se modificó ningún permiso.
