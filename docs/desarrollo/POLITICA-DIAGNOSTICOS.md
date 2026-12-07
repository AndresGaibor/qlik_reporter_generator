# Política de diagnósticos técnicos

## Vigente

- El perfil técnico es **administrador con sesión válida fuera del modo usuario final**.
- No existe todavía un permiso específico «administrador técnico»; la autorización
  se deriva de `roles`/`esSuperadmin` de la sesión.
- El modo usuario final es una **preferencia de presentación** enviada por cookie.
  Reduce privilegios de UI, pero no crea ni sustituye permisos.
- El backend decide con la sesión. La cookie de modo usuario final solo puede
  quitar la información técnica; nunca concederla.
- Un usuario operativo no obtiene campos técnicos modificando el hash de la URL,
  la cookie o los parámetros: las rutas de reportes redactan la respuesta en el
  servidor.
- Un administrador que borra la cookie de modo usuario final recupera el acceso
  técnico porque su rol de administrador lo autoriza por diseño.

## Datos redactados para perfiles operativos

- `preflight`: SQL, hash, operaciones no soportadas, mensaje interno de
  validación.
- `resumen`: tablas, datasets y tabla destino.
- `ejecuciones`: scripts, SQL, hash, URI de GCS, IDs de automatización/run,
  correo, job/proyecto/location, métricas de infraestructura, errores del
  proveedor y detalles de diagnóstico.
- Las respuestas se construyen con **proyección explícita de campos públicos**;
  no se propaga el objeto completo para luego borrar una lista de claves.

## Datos operativos conservados

- Identidad y nombre del ejecutor.
- Estado, fechas, duración total, progreso y mensajes operativos controlados.
- Resultado y disponibilidad de archivos.
- IDs mínimos necesarios para aislamiento de tenant y navegación autorizada.

## Pruebas

- `apps/api/src/modulos/reportes/http/rutas-reportes-dataflow.test.ts` comprueba
  admin, usuario operativo y administrador en modo usuario final, incluyendo
  propiedades técnicas simuladas y objetos anidados.
- No se eliminan datos de auditoría almacenados; solo se redactan en la
  respuesta HTTP.

## Decisión pendiente

Si el negocio requiere separar administración empresarial de administración
técnica, debe añadirse un permiso específico a la infraestructura de
autorización existente. No se introduce esa arquitectura mientras no exista una
necesidad demostrada.
