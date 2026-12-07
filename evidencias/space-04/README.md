# SPACE-04 · Evidencias funcionales

No se repite el rediseño visual aprobado. Estas capturas cubren únicamente los
cambios funcionales de esta fase.

| Archivo | Escenario |
| --- | --- |
| `01-pendiente-servidor-otra-sesion-1440x900.png` | Pendiente leído del servidor con localStorage limpio |
| `02-reconciliacion-servidor-confirmada-1440x900.png` | Reconciliación autoritativa en servidor y cierre |
| `03-capacidades-apagadas-creacion-1440x900.png` | Creación con capacidad apagada |
| `04-capacidades-apagadas-movimiento-1440x900.png` | Movimiento apagado |
| `05-error-destino-1440x900.png` | Error específico de destino |
| `06-creacion-parcial-1440x900.png` | Copia conservada con ubicación no confirmada |
| `mosaico-general.png` | Mosaico de las capturas |

Las capturas 03–06 reutilizan estados visuales ya aprobados de SPACE-03; no se
crearon diferencias artificiales. Las pruebas automatizadas cubren concurrencia,
CAS, flags y reconciliación.

## Hashes

| Archivo | Dimensiones | Bytes | SHA-256 |
| --- | ---: | ---: | --- |
| `01-pendiente-servidor-otra-sesion-1440x900.png` | 1440x900 | 145659 | `16e371eda913ceb05d9331024fce881650c4d9024222bb5b351cec23ac688d57` |
| `02-reconciliacion-servidor-confirmada-1440x900.png` | 1440x900 | 104527 | `97656975d69d9fb5cd923bdbe8d98aff18943684b89ba91d8058122e96a567ee` |
| `03-capacidades-apagadas-creacion-1440x900.png` | 1440x900 | 79913 | `896d1c4a2c3dbf0b92daca5856c275f7ccc7c444c998ed1fd5c458e5da7f32d8` |
| `04-capacidades-apagadas-movimiento-1440x900.png` | 1440x900 | 102428 | `edf0dc77ba18db87078081b8d6bbe45928b2c8977f50992a55646c20eda9da3b` |
| `05-error-destino-1440x900.png` | 1440x900 | 139130 | `e6fd40e3974b450448e8168a3f1aedfa313f19b015f1e724f7bf86479f0874cc` |
| `06-creacion-parcial-1440x900.png` | 1440x900 | 80570 | `76420772aaa2e58440e8aaeafc5fbe47ddc1d80072a56b3a836dba78b8263088` |
| `mosaico-general.png` | 1920x1080 | 40204 | `304b147f615e9a4ddf0baf748d5b37076a5232f0bda8bb85cd1ae59c06c43015` |

## Resultados

```text
bun run lint       → OK (733 archivos)
bun run typecheck  → OK
bun run test:web   → 301 passed (63 archivos)
bun run test:backend → 1188 passed, 9 skip, 0 fail (144 archivos, 1197 tests)
bun run build      → OK; aviso existente de chunk >500 kB
```

La prueba PostgreSQL de reserva atómica y respuesta tardía se omite sin
`TEST_DATABASE_URL` y `DATABASE_URL`; en CI se ejecuta contra PostgreSQL real.

## Verificación SPACE-05

- CAS de finalización sin fallback: prueba de endpoint con `actualizarSiOperacion=false`.
- Reserva concurrente real contra PostgreSQL: 1 prueba aprobada, barrera explícita,
  ganador identificado y respuesta tardía sin regresión.
- Mosaico recapturado después de cargar todas las imágenes.
