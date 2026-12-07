# REP-UI-04 · Ajustes finales de cierre

No se modificó el diseño aprobado: colores, distribución, densidad, filtros, paginación ni el patrón de nombre neutro y fila clickeable.

Base del parche: árbol reconstruido de REP-UI-03 (`a500c6ca` + `REP-UI-03-incremental.patch`). `REP-UI-04-incremental.patch` contiene solo los 19 archivos de esta fase.

## 1. REP-025 · Divulgación mínima de errores (P1)

El saneamiento por expresiones regulares dejó de ser el control. Se eliminó `sanitizar-detalle.ts` y su prueba.

### Servidor

- `responderError` decide el detalle público en el borde de serialización: los `detalles` se eliminan en todo error ≥ 500 y en 4xx cuyo código no está en una lista funcional (`VALIDACION`, `DATOS_INVALIDOS`, `EXECUTION_RISK_CONFIRMATION_REQUIRED`, `PLANTILLA_INCOMPATIBLE`).
- Se añadió `mensajePublico` al contrato de error. Los 5xx respondidos como `ErrorAplicacion` (mensajes redactados por el dominio) y los de Qlik se marcan públicos; los no controlados no.
- El manejador central usa un mensaje genérico para errores no controlados y conserva `trazaId`/referencia. `ErrorApiQlik` dejó de reenviar el mensaje crudo del proveedor: solo usa su catálogo controlado.
- `responderErrorAdmin` ya no devuelve `error.message` en 500.
- Las referencias solo se emiten si cumplen `[A-Za-z0-9._-]{4,64}`; si un incidente no genera referencia, se usa el `trazaId` como referencia pública.
- Se mantienen mensajes funcionales seguros: validación 400/422 (incluye `razon` de plantilla), riesgo 409 con hash y mensajes de dominio 5xx redactados (p. ej. «No se pudo completar la configuración inicial»).

### Cliente y presentación

- Para 5xx el cliente ignora el mensaje del servidor salvo que llegue `mensajePublico: true`; en ese caso lo muestra. Los `detalles` de un 5xx nunca se conservan.
- `EstadoError` ya no muestra detalles técnicos ni el mensaje interno: conserva el título/descripción de la pantalla, muestra `Referencia: …` y un botón «Copiar» (con confirmación «Copiada»). Referencias con formato inválido se omiten.
- La presentación de la pantalla de error no cambió (mismo encabezado, tarjeta y botón «Reintentar»).

### Pruebas añadidas

- Backend: error no controlado con cookies multivalor, credenciales en JSON, SQL multilínea y Bearer → mensaje genérico, sin detalles ni secretos; mensaje 5xx de dominio conservado y sin detalles; validación 4xx conservada; código no funcional sin detalles; referencia inválida omitida; Qlik 502 sin cuerpo del proveedor.
- Cliente: 5xx sin marcador → mensaje genérico y detalles descartados, referencia desde `trazaId`; 5xx con `mensajePublico` → mensaje seguro mostrado.
- DOM: sin `details` ni `data-detalle-error`, sin datos sensibles, referencia visible y copia al portapapeles.
- Comprobación en navegador: el DOM del error no contiene `Cookie`, `hunter2`, `SELECT`, `Bearer` ni el token simulado; muestra `Referencia: trace-2026-0042` y «Copiar».

Riesgo residual documentado: los mensajes 4xx redactados por el dominio se consideran seguros y se muestran para que el usuario corrija la operación; una futura incorporación de texto externo en un mensaje 4xx debería revisarse.

## 2. REP-026 · Textos largos

- En móvil el nombre del reporte usa `whitespace-normal break-words` y ocupa varias líneas; no depende de hover y no muestra emergente porque no hay truncamiento.
- En escritorio se conserva el emergente aprobado: solo aparece si `scrollWidth > clientWidth`, con ratón y foco, y Escape lo oculta sin mover el foco.
- El emergente es de solo lectura y `pointer-events-none`: no contiene acciones que requieran mantener el cursor encima y no bloquea Ejecutar ni el menú.
- No se reintrodujeron enlaces verdes ni subrayados.

## 3. REP-027 · Accesibilidad responsive

- Árboles entregados para escritorio y móvil en Chromium y WebKit: `table`, `rowgroup`, `row`, `columnheader`, `cell`; en móvil cada `cell` conserva su etiqueta («Reporte», «Espacio», …).
- WebKit se ejecutó como motor headless; no se afirma que Safari (navegador) haya sido verificado.
- Los árboles móviles de ambos motores son idénticos byte a byte por la serialización; es una coincidencia legítima y se documenta en el manifiesto.

## 4. REP-028 · Navegación

- La fila dejó de usar `window.location.assign`: la página pasa `onAbrirDetalle` con `useNavigate()` de TanStack Router. Se conserva el enlace semántico del nombre y la apertura convencional en otra pestaña.
- Se verificó que el documento no se recarga: una marca en `window` sobrevive al cambio de ruta.
- Para conservar la página al volver, el número de página se sincroniza con `?pagina=` usando `history.replaceState`, igual que la búsqueda. La búsqueda ya vivía en la URL y el espacio en el almacén existente.
- Verificado en navegador: búsqueda `a` + página 2 → detalle → regreso: URL `?busqueda=a&pagina=2`, input con `a` y «Página 2 de 3». Filtro «Comercial» → detalle → regreso: filtro conservado.
- Ejecutar y el menú no navegan; se mantienen las guardas por objetivo interactivo, modificadores y selección de texto.

## 5. REP-029 · Estimaciones parciales

- El contrato exige `bytesProcesados`, `costoEstimadoUsd` y `validacionBigQuery.exitosa`. No existe una estimación parcial con campos opcionales: el caso parcial real es `exitosa: false` con valores presentes.
- La UI solo muestra volumen y costo cuando `exitosa` es verdadera; si no, muestra «No disponible» y el aviso de costo desconocido, sin convertir el desconocido en cero.
- Prueba nueva: preflight con 2 GiB y $0,25 pero validación fallida → «No disponible» + aviso, sin mostrar los valores.
- Se mantienen las políticas de ejecución, límites y confirmaciones.

## 6. Archivos modificados

| Archivo | Cambio |
| --- | --- |
| `packages/contratos/src/comun/respuesta-api.ts` | `mensajePublico` en el error |
| `apps/api/src/nucleo/http/respuestas.ts` | Política de detalles, referencias y marcador público |
| `apps/api/src/plataforma/errores/manejador-http.ts` | Mensaje genérico para no controlados; referencia |
| `apps/api/src/modulos/qlik/infraestructura/error-api-qlik.ts` | Sin eco del mensaje del proveedor |
| `apps/api/src/modulos/admin/http/rutas-comunes.ts` | 500 sin `error.message` |
| `apps/api/src/modulos/reportes/http/rutas-reportes-dataflow.ts` | Envelopes de error por la política común |
| `apps/web/src/compartido/api/cliente.ts` | 5xx: mensaje público marcado y sin detalles |
| `apps/web/src/compartido/componentes/feedback/estado-error.tsx` | Referencia + copiar; sin detalles |
| `apps/web/src/compartido/utiles/sanitizar-detalle.ts` (+ test) | Eliminados |
| `apps/web/src/compartido/hooks/use-paginacion.ts` | Página inicial |
| `apps/web/src/modulos/reportes/pagina-reportes.tsx` | Navegación cliente y `?pagina=` |
| `apps/web/src/modulos/reportes/componentes/lista-reportes.tsx` | Nombre multilínea en móvil |
| Pruebas | Handler, app, setup, cliente, EstadoError, modal, página |

## 7. Verificación ejecutada

| Comprobación | Resultado |
| --- | --- |
| `bun run lint` | OK (710 archivos) |
| `bun run --cwd apps/web typecheck` | OK |
| `bunx vitest run` (web) | 59 archivos, 267 pruebas OK |
| `bun run test:backend` | 1118 pruebas: 1112 OK, 6 omitidas, 0 fallos |
| `bun run --cwd apps/web build` | OK (aviso previo de tamaño de chunk) |
| Fechas por zona (6 zonas) | 10/10 por zona |

No ejecutadas: E2E formales (no hay infraestructura), prueba en Safari (solo motor WebKit) ni integración real con Qlik/BigQuery.

## 8. Evidencias

En `evidencias/rep-ui-04/`: capturas de listado escritorio/móvil, error mínimo, navegación cliente, regreso con búsqueda/página, regreso con espacio, modal parcial, cuatro árboles de accesibilidad, mosaico, `MANIFIESTO-EVIDENCIAS.md` con hashes y `REP-UI-04-incremental.patch`.

## 9. Pendientes

- Persistencia de filas por página (heredada, sin cambio).
- Orden ascendente no expuesto (decisión aprobada).
- Los mensajes 4xx de dominio se muestran para corrección funcional; deben seguir siendo redactados por el servidor.
- Verificación real en Safari y con backend/Qlik/BigQuery en un entorno integrado.
