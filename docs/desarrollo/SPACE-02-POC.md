# SPACE-02 · POC pendiente en Qlik Cloud

## Estado

**Bloqueada.** No hay tenant de pruebas, Dataflow de prueba ni credenciales
autorizadas disponibles en este entorno. No se movió ningún Dataflow real.

## Qué falta acreditar

| Verificación | Estado |
| --- | --- |
| Listado real de Spaces y capacidades `create`/`update` | Pendiente |
| Representación real del espacio personal con la identidad efectiva | Pendiente |
| Copia directa en personal | Pendiente |
| Copia directa en compartido | Pendiente |
| Movimiento personal → compartido | Pendiente |
| Movimiento compartido → compartido | Pendiente |
| Movimiento compartido → personal | Pendiente |
| Persistencia del appId y aparición en Items | Pendiente |
| Propietario efectivo después del movimiento | Pendiente |
| Acceso a conexiones y edición posterior | Pendiente |
| Historial y descargas locales | Pendiente |
| Programaciones y recursos asociados | Pendiente |

## Procedimiento seguro

1. Usar un tenant de pruebas sin datos sensibles.
2. Crear un Dataflow de prueba autorizado y registrar su `appId`, espacio,
   propietario y programación.
3. Ejecutar cada dirección con una cuenta no administradora y comprobar Items
   con `resourceId` y `spaceId` (personal o UUID compartido).
4. Verificar que no se crean copias duplicadas, que el ID se conserva y que las
   programaciones no se recrean automáticamente.
5. Confirmar el acceso a conexiones y que el Dataflow sigue siendo editable.
6. Repetir con PAT, OAuth y cuenta de servicio para comprobar la identidad
   efectiva del espacio personal.
7. Documentar resultados y hashes de la evidencia antes de habilitar producción.

Hasta completar esta matriz, el cambio de espacio debe permanecer fuera de la
habilitación general de producción.
