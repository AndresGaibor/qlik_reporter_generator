# SPACE-04 · Correcciones de habilitación y garantías durables

## SPACE-019 · booleanos estrictos

Las capacidades solo se habilitan con la cadena exacta `true`:

```dotenv
ESPACIOS_CREACION_HABILITADA=true
ESPACIOS_MOVIMIENTO_HABILITADO=true
```

`false`, vacío, `0`, `1`, `TRUE`, `yes` o ausencia producen `false`. La
configuración se prueba desde `cargarConfiguracion` y desde
`GET /api/reportes/capacidades`.

## Política de denegación

- Sin `capacidadesEspacios`, el endpoint de capacidades devuelve ambas en
  `false` y las rutas rechazan las operaciones nuevas.
- Sin repositorio durable (`idempotencia.reservar`) el movimiento se rechaza.
- La creación con espacio explícito se rechaza sin la capacidad habilitada.
- La creación heredada de plantilla sigue disponible.

## Operaciones atómicas

`reservar` usa un único `INSERT ... ON CONFLICT DO UPDATE ... WHERE` sobre
`solicitudes_idempotentes`, con `operacionId` en la respuesta. Una operación
solo reemplaza a otra si la anterior quedó confirmada/rechazada; una operación
`enviando` o `desconocida` no se reemplaza. No hay `obtener → eliminar →
iniciar`.

Las actualizaciones finales usan CAS por `operacionId`, de modo que una
respuesta tardía de A no modifica a B. La reconciliación es un POST en servidor:
consulta Qlik, compara el destino y actualiza condicionalmente. No se elimina
una operación desconocida desde el navegador.

## Ejecución y movimiento

La ejecución falla cerrada si no puede consultar el estado durable. La
operación de movimiento bloquea ejecuciones pendientes y una segunda operación
del mismo appId. La ventana entre la consulta inicial de ejecuciones y la
reserva atómica sigue documentada; no se declara exclusión distribuida.

## Contrato de creación

`espacioSolicitadoId/Nombre` se separan de `espacioId/Nombre` efectivos. Si
`ubicacionVerificada=false`, no se devuelve el destino solicitado como espacio
efectivo.

## Pendiente

- La operación durable de creación parcial (SPACE-025) todavía no está
  implementada. La UI conserva el appId y no recopia, pero no existe una
  recuperación cross-browser para la creación.
- La POC real Qlik sigue bloqueada; las capacidades permanecen apagadas.
