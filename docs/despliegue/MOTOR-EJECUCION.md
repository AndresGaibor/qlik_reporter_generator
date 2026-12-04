# Motor persistente de ejecuciones

## Modos

| Configuración | Efecto |
|---|---|
| `MOTOR_MODO=activo` (predeterminado) | Acepta nuevas ejecuciones y procesa trabajos. |
| `MOTOR_MODO=drenando` | No acepta nuevas ejecuciones (HTTP 503 `MOTOR_NO_ACEPTA_EJECUCIONES`), pero sigue despachando, reconciliando, cancelando y procesando lo ya aceptado. |
| `MOTOR_MODO=desactivado` | El proceso no arranca y la API rechaza nuevas ejecuciones. |
| `MOTOR_EJECUCION_ACTIVO=false` | Compatibilidad: vuelve al despacho síncrono legacy. No usar con trabajos pendientes. |

El proceso se inicia con `bun run --cwd apps/api motor` o con el servicio `motor` de Compose.

## Drenaje

1. Cambiar `MOTOR_MODO=drenando` y reiniciar el servicio `motor`.
2. La API deja de aceptar ejecuciones nuevas.
3. Esperar a que `motor.metricas` reporte `trabajosPendientes=0`, `trabajosReservados=0` y sin ejecuciones `resultado_desconocido`.
4. Si quedan ejecuciones bloqueadas, revisarlas con `GET /api/reportes/:flujo/ejecuciones/:id` y solicitar reconciliación manual autorizada.
5. Solo apagar el motor cuando no existan trabajos pendientes ni resultados desconocidos.

## Recuperación tras reinicio

El motor reconstruye el trabajo desde PostgreSQL:

- Los trabajos `pendiente` y los `reservado` con lease vencido vuelven a reservarse.
- Las ejecuciones activas sin trabajo se reprograman automáticamente.
- Las ejecuciones con `run_id_qlik` se reconcilian contra Qlik/BigQuery.
- Las ejecuciones históricas sin run se migraron a `resultado_desconocido` + `requiere_revision`; no se reenvían.

Reconciliación manual:

```bash
curl -X POST https://<host>/api/reportes/<flujoId>/ejecuciones/<ejecucionId>/reconciliar \
  -H 'Origin: https://<frontend>' \
  -b 'sesion_usuario=<cookie>'
```

Requiere rol administrador.

## Cancelación

- Qlik Automate: `POST /api/workflows/automations/{id}/runs/{runId}/actions/stop` (API oficial vigente).
- BigQuery: cancelación del job principal con proyecto y ubicación registrados.
- Talend: no observable en la integración actual; se informa `no_verificado`.
- Archivos GCS: no se eliminan como parte de la cancelación.

La UI solo muestra `detenida` cuando la reconciliación confirma el estado remoto.

## Métricas

Cada 30 segundos el motor registra `motor.metricas` con trabajos pendientes/reservados, leases vencidos, ejecuciones activas/desconocidas/bloqueadas, errores de reconciliación, cancelaciones pendientes y segundos desde la última verificación exitosa.
