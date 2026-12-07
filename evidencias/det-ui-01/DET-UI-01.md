# DET-UI-01 · Rediseño funcional del detalle y sistema de feedback

## Estado

- Implementado sobre `main`.
- Commit desplegado: `3430bf1` (`fix(api): completar sesión en la prueba de preflight`).
- URL pública: <https://qlikreport.aliwareint.com>.
- Despliegue Compose verificado: `postgres`, `api`, `web` healthy; `motor` iniciado.
- `GET /api/ready` público: `200`, `db: connected`.

## Alcance implementado

### DET-001 · Separación técnica/operativa

- «Evidencia técnica» pasa a «Información técnica».
- La pestaña solo se muestra a administradores fuera del modo usuario final.
- El hash `#tecnico` y los cambios de perfil se resuelven en el cliente.
- El backend redacta, no solo oculta:
  - preflight: SQL, hash y operaciones no soportadas;
  - resumen: tablas y datasets de fuentes;
  - ejecuciones: scripts, SQL, hash, job/proyecto/location, correo, IDs internos y métricas de infraestructura;
  - conserva únicamente duración operativa.
- Pruebas de admin, usuario operativo y administrador en modo usuario final.

### DET-002 · Encabezado

- Nombre, espacio y fecha real de modificación visibles.
- Cinco acciones operativas visibles: Gestionar acceso, Editar/Ver en Qlik Cloud, Actualizar reporte, Ver descargas y Ejecutar reporte.
- Solo se muestran acciones autorizadas.
- «Editar en Qlik Cloud» solo cuando el usuario puede editar; si no, «Ver en Qlik Cloud».
- Acciones en segunda línea para no comprimir el nombre; 36 px de altura; unidades de 8 px.
- Actualización con texto «Actualizando…», toasts de éxito, parcial y error.
- Se conservan los datos previos cuando una actualización falla.

### DET-003 · Resumen

- «Contenido del reporte».
- Sin el fallback genérico.
- Período localizado (`1 ene – 30 nov 2026`).
- Fuentes, campos y filtros en secciones compactas y plegables.
- Cantidades sin duplicar contadores.
- Filtros con etiqueta, operador, valor, obligatoriedad y campo técnico.
- Distingue período no disponible de «Sin período fijo».

### DET-004 y DET-014 · Estimación y preflight incompatible

- «Estimación» con datos y costo directos, sin KPI anidados.
- Formato local: `5 GiB`, `$0,03 USD`; no convierte desconocidos en cero.
- «Listo para ejecutar» solo con validación exitosa.
- Advertencia de costo elevado conservada.
- Incompatibilidad bloquea «Ejecutar reporte».
- Mensaje operativo y acciones «Ver en Qlik Cloud» / «Actualizar estimación».
- Causas internas solo para perfiles técnicos.

### DET-005 y DET-011 · Historial y resultados

- Tabla compacta con fecha, ejecutor, estado, duración, resultado y acciones.
- Fila expandible con fecha completa, origen, resultado, error operativo seguro y diagnóstico técnico autorizado.
- Correo, scripts, hashes y métricas no aparecen en la tabla principal.
- Resultados diferenciados: registros/archivos, sin registros, sin archivos compartidos, archivos eliminados, error y cancelación.
- Estados de carga y error del historial en su propia región, con reintento.
- En móvil se convierte en registros etiquetados, sin botón-fila con controles anidados.

### DET-008 · Vista previa

- «Vista previa», acción secundaria «Generar vista previa».
- Columnas y filas reales de la muestra.
- Nota unificada para valores orientativos y cálculos simulados.
- Sin badges redundantes de aproximación.
- Scroll horizontal dentro de la tabla.
- Error controlado sin mensajes internos.

### DET-009, DET-010, DET-015 y DET-016

- Fechas operativas `6 dic 2026 · 21:14`.
- Períodos con un día, mismo mes, meses distintos, años distintos y extremos ausentes.
- Panel activo persistente, sin duplicar badge/estado.
- Progreso indeterminado explícito, sin porcentajes inventados y con `prefers-reduced-motion`.
- Cronómetro fuera de `aria-live`.
- Carga inicial con `PageLayout` y skeletons visibles, sin nombre inventado.
- Cancelación con título, descripción, consecuencias y botones solicitados.
- Se conserva la advertencia de compartición de archivos.

### DET-006 y notificaciones

- Catálogo de errores por estado HTTP/contexto en el detalle.
- 403, 404, 401, red, servidor y error general con copias distintas.
- Referencia pública copiable; sin identificadores ficticios.
- Resumen, historial, estimación y vista previa conservan datos previos ante fallos de actualización.
- Toasts: «Reporte actualizado», «Parte de la información no pudo actualizarse», «No se pudo actualizar el reporte», «Ejecución iniciada», «No se pudo iniciar la ejecución», «Cancelación solicitada», «No se pudo solicitar la cancelación», «Acceso actualizado», «No se pudieron guardar los cambios».

## Matriz de permisos

| Perfil | Resumen | Historial | Información técnica | Gestionar acceso | Editar Qlik |
| --- | --- | --- | --- | --- | --- |
| Administrador | Sí | Sí | Sí | Sí | Sí |
| Administrador en modo usuario final | Sí | Sí | No | No | No (solo ver) |
| Propietario operativo | Sí | Sí | No | Sí | Sí |
| Compartido operativo | Sí | Sí | No | No | No (solo ver) |
| Sin acceso | 403 | — | — | — | — |

La autorización efectiva se aplica también en el API; la UI no es la única barrera.

## Verificación

Ejecutado sobre `main` después del merge:

- `bun run typecheck`: OK.
- `bun run test:web`: **267 pass**, 0 fail.
- `bun run test:backend`: **1170 pass**, 6 skip, 0 fail.
- Prueba de autorización de reportes: **34 pass**.
- `docker compose up -d --build`: imágenes reconstruidas y servicios healthy.
- `https://qlikreport.aliwareint.com/api/ready`: `200` y base conectada.

## Evidencias

Capturas reales con navegador WebKit headless, `deviceScaleFactor: 1`, zoom 1 y red interceptada por fixtures. No se ejecutaron llamadas reales a Qlik, BigQuery o GCS.

- Las capturas de escritorio usan 1920×1080, 1440×900 y 1366×768.
- Tablet: 768×1024; móvil: 390×844.
- Se verificó `scrollWidth == innerWidth` en 390 px.
- La captura pública corresponde a <https://qlikreport.aliwareint.com>.
- El detalle de hashes y dimensiones está en `MANIFIESTO-EVIDENCIAS.md`.

## Contenido del entregable

- `DET-UI-01.md`: esta memoria.
- `MANIFIESTO-EVIDENCIAS.md`: inventario con dimensiones y SHA-256.
- `DET-UI-01.patch`: diff de la implementación sobre la línea base.
- Capturas PNG de estados, perfiles, responsive, actualización, errores, historial, vista previa, técnico y despliegue.

## Límites conocidos

- Las capturas se generaron con WebKit headless, no con Chromium.
- Los datos de las capturas son fixtures; no representan datos productivos.
- La captura del diálogo de cancelación se regeneró con la copia final.
- El modo usuario final es una reducción de privilegios de UI respaldada por cookie y redacción del API; no sustituye la autorización de backend.
