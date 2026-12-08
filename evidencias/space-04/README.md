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

## Manifiesto

Dimensiones, bytes, SHA-256 y duplicados se generan automáticamente en
`MANIFIESTO.md` y `MANIFIESTO.json` con
`bun scripts/generar-manifiesto-evidencias.ts evidencias/space-04`.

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
