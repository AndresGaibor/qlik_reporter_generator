# Centro de diagnóstico

Acceso: **Configuración → Centro de diagnóstico**. No forma parte del menú global.

## Incidentes

Un incidente agrupa ocurrencias equivalentes por organización, tenant, servicio, operación, código y recurso. La referencia pública (`INC-…`) se muestra al usuario y permite localizarlo desde el filtro **Referencia**. No es una credencial: el backend vuelve a comprobar organización y tenant en cada consulta.

Estados:

- **Abierto**: hay ocurrencias sin reconocer.
- **Reconocido**: un administrador lo revisó; no implica que se haya resuelto.
- **En recuperación**: se solicitó una acción administrativa (por ejemplo, reconciliación).
- **Requiere revisión**: el motor agotó sus intentos o el despacho remoto es incierto.
- **Resuelto**: cierre administrativo o recuperación declarada, siempre con motivo.

Si el problema reaparece después de un cierre, la siguiente ocurrencia reabre el mismo incidente y conserva su historial.

## Acciones disponibles

- **Reconocer**: deja constancia de revisión. No cambia la ejecución remota.
- **Solicitar reconciliación**: solo se habilita para ejecuciones no terminales. Programa una consulta de estado; no repite el despacho incierto.
- **Cerrar incidente**: exige motivo y distingue *recuperación verificada* de *cierre administrativo*.
- **Ver ejecución**, **Ver worker en Qlik** y **Abrir configuración**: navegación contextual autorizada.

No existe un botón universal de reparación ni se permite forzar ejecuciones, liberar workers ocupados, repetir despachos inciertos o cambiar credenciales desde el centro.

## Registro de accesos

Cada intento de login se registra desde su inicio, incluso si falla antes de identificar al usuario. Etapas observadas: resolución de tenant/usuario, redirección, callback, validación de `state`, intercambio de código, consulta de identidad, vinculación y creación de sesión.

Un intento `pendiente` con más de 15 minutos se presenta como **expirado**. Las cancelaciones de Qlik (`access_denied`) se registran como **cancelado**, no como fallo técnico.

## Diagnóstico de Talend con Personal Access Token

Un `401` de Talend se clasifica como autenticación, no como expiración automática. Posibles causas: token vencido, revocado, incorrecto o conexión desactualizada.

Para corregirlo:

1. Abrir **Qlik Automate → Connections → Talend Cloud**.
2. Revisar la conexión usada por la automatización del worker.
3. Reemplazar el Personal Access Token con uno válido y con acceso a la tarea.
4. Ejecutar nuevamente y verificar el nuevo intento en el reporte.

La aplicación no lee, muestra ni modifica el valor del token.

## Despacho incierto

Si Qlik no confirma el inicio, la ejecución conserva `resultado_desconocido` y la referencia del incidente. **No se debe iniciar otra ejecución** hasta revisar los runs del worker. La reconciliación administrativa solo vuelve a consultar el estado remoto; no repite el POST.

## Retención y seguridad

- No se guardan tokens, secretos, cookies, códigos OAuth, SQL completo, URLs firmadas ni cuerpos HTTP completos.
- Los detalles se sanitizan con una lista de claves permitidas/redactadas.
- Las consultas están paginadas y limitadas por rango de fechas.
- La auditoría existente se conserva; el diagnóstico no la reemplaza ni permite borrarla.
- No se activan eliminaciones automáticas: la retención de 90 días queda como propuesta sujeta a aprobación.
