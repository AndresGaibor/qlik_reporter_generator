# SPACE-03 · Evidencias

## Alcance

- **UI real** en navegador WebKit con fixture HTTP; no se repitieron las capturas
  de SPACE-02.
- **POC Qlik:** no ejecutada. No hay tenant ni credenciales autorizadas. Las
  operaciones nuevas quedan deshabilitadas por defecto.
- Cambios de esta fase: habilitación controlada, operaciones durables,
  comparación semántica, autorización conservadora de Personal, recuperación de
  pendientes y corrección del selector recortado.

## Escenarios

| Archivo | Escenario |
| --- | --- |
| `01-deshabilitado-creacion-1440x900.png` | Creación con selector oculto por flag; conserva espacio heredado |
| `02-deshabilitado-movimiento-1440x900.png` | Detalle sin control de movimiento por flag |
| `03-habilitado-creacion-1440x900.png` | Tenant de pruebas con creación habilitada |
| `04-selector-sin-recorte-1440x900.png` | Selector desplegado; ya no queda recortado por el modal |
| `05-habilitado-movimiento-1440x900.png` | Modal de movimiento habilitado y advertencia refinada |
| `06-selector-movimiento-sin-recorte-1440x900.png` | Selector dentro del modal de movimiento sin recorte |
| `07-error-destino-1440x900.png` | `SIN_PERMISO_DESTINO` específico, no 403 genérico |
| `08-sesion-caducada-1440x900.png` | `SESION_EXPIRADA` |
| `09-creacion-parcial-recuperable-1440x900.png` | Copia con ubicación/registro no confirmados |
| `10-pendiente-antes-recarga-1440x900.png` | Operación desconocida antes de recargar |
| `11-pendiente-recuperado-recarga-1440x900.png` | Pendiente recuperado desde el servidor tras recargar |
| `12-pendiente-otra-sesion-1440x900.png` | Pendiente mostrado con localStorage limpio (otra sesión/navegador simulado) |
| `mosaico-general.png` | Mosaico de las capturas |

Las capturas 10, 11 y 12 pueden compartir la misma apariencia porque representan
el mismo estado autoritativo recuperado por caminos distintos; no se inventaron
diferencias visuales.

## Hashes

| Archivo | Dimensiones | Bytes | SHA-256 |
| --- | ---: | ---: | --- |
| `01-deshabilitado-creacion-1440x900.png` | 1440x900 | 79913 | `896d1c4a2c3dbf0b92daca5856c275f7ccc7c444c998ed1fd5c458e5da7f32d8` |
| `02-deshabilitado-movimiento-1440x900.png` | 1440x900 | 102428 | `edf0dc77ba18db87078081b8d6bbe45928b2c8977f50992a55646c20eda9da3b` |
| `03-habilitado-creacion-1440x900.png` | 1440x900 | 82342 | `167accbb6772e8fbdcb1db596ec78559a1c7512604355d2b015d66280cebec1c` |
| `04-selector-sin-recorte-1440x900.png` | 1440x900 | 85165 | `2d34d73475e5d650922e4cb1e7a9ccead2bf7cd787144c2d6dec8efdbd22af40` |
| `05-habilitado-movimiento-1440x900.png` | 1440x900 | 134751 | `ebd9057d7c81a98488c8bf8dacb23b550cf8a525b71cd4034aaadfe7a544339f` |
| `06-selector-movimiento-sin-recorte-1440x900.png` | 1440x900 | 123529 | `3831519de2c9193704c416bae48565e12d30a34ddce67116c9f446c4c93d3a8b` |
| `07-error-destino-1440x900.png` | 1440x900 | 139130 | `e6fd40e3974b450448e8168a3f1aedfa313f19b015f1e724f7bf86479f0874cc` |
| `08-sesion-caducada-1440x900.png` | 1440x900 | 44514 | `91c27e0f097468e192cf966d6ef56e5360dd9056296f2879ff95e51f16134419` |
| `09-creacion-parcial-recuperable-1440x900.png` | 1440x900 | 80570 | `76420772aaa2e58440e8aaeafc5fbe47ddc1d80072a56b3a836dba78b8263088` |
| `10-pendiente-antes-recarga-1440x900.png` | 1440x900 | 146999 | `435dbe66655683ac3ba6c8955c8b642c7a4dc1ecaf28a31a28f221c45ee8d904` |
| `11-pendiente-recuperado-recarga-1440x900.png` | 1440x900 | 146999 | `435dbe66655683ac3ba6c8955c8b642c7a4dc1ecaf28a31a28f221c45ee8d904` |
| `12-pendiente-otra-sesion-1440x900.png` | 1440x900 | 146999 | `435dbe66655683ac3ba6c8955c8b642c7a4dc1ecaf28a31a28f221c45ee8d904` |
| `mosaico-general.png` | 1920x1803 | 379812 | `7a9366cc20fb6e78c2f9044978d586236f82b55a5cae315986b9028d7efe9d11` |

## Límites

- La creación parcial recuperable aún no tiene una fila durable propia; el
  `appId` se conserva y la UI no recopia, pero no hay consulta cross-browser
  para esa creación. Queda pendiente para la POC/iteración.
- La operación durable de movimiento usa `solicitudes_idempotentes`; dos
  movimientos del mismo `appId` quedan bloqueados.
- La ejecución comprueba movimientos pendientes, pero la ventana entre la
  consulta inicial de ejecuciones activas y el registro de la operación no es
  una exclusión atómica distribuida. Se documenta como limitación.
- No se acreditó la semántica de Personal con PAT/OAuth/cuenta de servicio.

## Resultados de pruebas

```text
bun run lint       → OK (731 archivos)
bun run typecheck  → OK
bun run test:web   → 301 passed (63 archivos)
bun run test:backend → 1187 passed, 6 skip, 0 fail (143 archivos, 1193 tests)
bun run build      → OK; aviso existente de chunk >500 kB
```
