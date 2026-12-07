# DET-UI-00 · Levantamiento visual del detalle de reportes

Fase de evidencia, sin rediseño. No se modificó la estética aprobada del listado ni se cambió la composición del detalle. Se implementaron solo los pendientes técnicos de REP-UI-04 (§11) y se generó el inventario completo para la auditoría DET-UI-01.

## 1. Método

- Fixtures controlados por intercepción de red: reporte propio con 3 fuentes, 12 campos, 2 filtros y período; ejecuciones completada, fallida, en curso y detenida; descarga con 3 partes; vista previa con 3 filas.
- Cada escenario se abrió en una pestaña limpia para evitar que una ruta interceptada anterior ganara por precedencia. Antes de capturar se comprobó el estado en el DOM (texto, pestaña, error, diálogo).
- Viewport y `deviceScaleFactor` se fijaron con `page.setViewport(..., deviceScaleFactor: 1)` antes de cada captura; los PNG de viewport se validaron contra el tamaño declarado. Las páginas completas se documentan con su altura real.
- Se detectaron duplicados por SHA-256. Los dos pares de error 403/404 y las páginas completas sin scroll se explican en el manifiesto.
- No se ejecutaron operaciones destructivas ni llamadas reales a Qlik/BigQuery. Todas las respuestas son fixtures.

## 2. Ajustes técnicos de REP-UI-04 (§11)

### Seguridad de errores

- `responderError` ya no asume público un mensaje 5xx: exige `mensajeSeguro === true`. Si no se marca, **sustituye el mensaje antes de serializar** por «Ocurrió un error interno. Inténtalo nuevamente.».
- Los 5xx redactados por el dominio se marcaron explícitamente en el manejador central y en cada responder directo (setup, admin, descargas, diagnóstico, reportes, base de datos).
- `ErrorApiQlik` ya no reenvía el mensaje del proveedor: solo catálogo controlado.
- `detalles`: se permiten únicamente por código y propiedades conocidas: hash de riesgo (64 hex), `tipo`/`razon` de plantilla, y estructuras de validación con solo strings/números/booleanos, sin controles y con tamaño acotado. Cualquier otro detalle se elimina.
- `codigo` se valida contra `[A-Za-z0-9_.-]{1,80}`; `accionRecomendada` solo se envía en 4xx, sin controles y hasta 300 caracteres; `referencia` solo con formato seguro.
- Resultado: las respuestas 5xx no contienen mensajes internos ni detalles; los 4xx conservan validaciones funcionales. Pruebas de red en `manejador-http.test.ts` con cookies multivalor, JSON con credenciales, SQL multilínea, Bearer, Qlik, códigos y referencias inválidas.

### Copia de referencia

- `EstadoError` mantiene la referencia y el botón «Copiar», anuncia el resultado con `aria-live="polite"` (`Referencia copiada al portapapeles`), reinicia la confirmación al cambiar la referencia y muestra «No se pudo copiar la referencia» sin afirmar éxito cuando el portapapeles falla. Pruebas de éxito, fallo y reinicio.

### Tooltips de nombres truncados

- El emergente de escritorio ahora es `pointer-events-auto`, se puede consultar con el cursor, se descarta con Escape (también fuera del enlace) y se restablece al salir del hover o perder el foco. Se mantiene `aria-hidden` porque el texto accesible ya es el nombre completo del enlace.

## 3. Hallazgos del levantamiento

1. **Desbordamiento horizontal en móvil (390 px)**: las tarjetas de resumen y estimación superan el ancho del viewport; el texto se corta a la derecha. Afecta a la lectura y a las acciones de la parte inferior.
2. **Carga inicial sin contexto**: «Cargando reporte…» se muestra fuera de `PageLayout`, sin encabezado, migas ni pestañas.
3. **Errores indistinguibles**: 404, 403, 401, 500 y error de red renderizan la misma tarjeta genérica; 403 y 404 son idénticos byte a byte. No hay referencia de incidencia en el detalle.
4. **Período sin localizar en el resumen**: «2026-01-01 al 2026-11-30» mientras el modal ya usa «1 ene – 30 nov 2026»; inconsistencia de formato.
5. **Evidencia técnica expuesta a todo usuario autenticado**: pestaña con SQL, scripts, hashes, job/proyecto/location sin gating de rol. La propia UI advierte que no es necesaria para operar.
6. **Duplicación de feedback**: cajas de error/aviso inline en resumen, preflight, vista previa y panel; badges propios; vacíos inline. No usan `EstadoError`/`Badge`/`EmptyState`.
7. **Pestañas en móvil**: las tres etiquetas se parten en varias líneas y comprimen el área táctil; no hay overflow horizontal de pestañas, pero la densidad es alta.
8. **Sin acciones Editar/Duplicar/Eliminar/Descargar directo** en el detalle; el enunciado las lista condicionalmente y aquí no existen.
9. **Estado completado sin registros** no tiene mensaje específico; se muestra «0 registros» dentro de la metadata.
10. **Ejecución fallida**: el mensaje del backend se muestra dentro de la tarjeta; útil, pero no se distingue de otros avisos del mismo color.

## 4. Permisos

Resumen en `MATRIZ-PERMISOS.md`. Destaca que la pestaña Evidencia técnica no tiene comprobación de rol en el frontend; depende solo de que el API permita cargar reporte/preflight. El botón Gestionar acceso sí respeta propietario/admin administrativo, y el admin en modo usuario final lo pierde.

## 5. Inventarios

- `INVENTARIO-MENSAJES.md`: textos de página, resumen, estimación, evidencia, auditoría, panel, cancelación, vista previa, errores y diálogos, con origen, permisos, dinamismo y riesgo.
- `INVENTARIO-COMPONENTES-FEEDBACK.md`: componentes reales, variantes, usos y duplicaciones.
- `INVENTARIO-ACCIONES.md`: acciones, diálogos, efectos, estados y permisos; incluye las ausentes.
- `INVENTARIO-ESTADOS.md`: cada estado del enunciado, cómo se produjo, captura y limitaciones.

## 6. Verificación

| Comprobación | Resultado |
| --- | --- |
| `bun run --cwd apps/web typecheck` | OK |
| `bunx vitest run` (web) | 59 archivos, 269 pruebas OK |
| `bun run test:backend` | 1137 pruebas: 0 fallos, 6 omitidas |
| `bun run --cwd apps/web build` | OK (aviso previo de tamaño de chunk) |
| Biome sobre archivos tocados | OK (19 archivos) |
| Biome global | **Falla en archivos P03c2 ajenos a esta fase** (`metadata-fisica-*`, `catalogo-fisico-*`, `metadata-procedencia-fisica`); no se modificaron. |
| Validación de capturas | 48 PNG; viewport exacto para capturas de pantalla; hashes y dimensiones en manifiesto |

No ejecutadas: E2E formales, Safari real (solo Chromium) e integración Qlik/BigQuery. El error al iniciar la ejecución y el error al cancelar no se capturaron: la interceptación por URL del harness no distingue método (GET/POST comparten `/ejecuciones`), por lo que no se presentan como verificados.

## 7. Evidencias

`evidencias/det-ui-00/` contiene 48 capturas PNG a resolución real, el mosaico, el manifiesto con viewport/DSF/zoom/dimensiones/hash, los cuatro inventarios y `MATRIZ-PERMISOS.md`. Las capturas de error y estados usan fixtures interceptados.

## 8. Parche

`DET-UI-00-ajustes-tecnicos.patch`: 17 archivos, calculado contra el estado final de REP-UI-04 (reconstruido) y verificado con `git apply --check`. Incluye la política explícita de errores, el catálogo de detalles, la corrección de Qlik, la copia accesible y el tooltip.
