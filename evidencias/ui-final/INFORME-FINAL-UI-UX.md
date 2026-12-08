# Informe final UI/UX — QLIK-UI-FINAL

## Resultado

Se completó una sola integración de escritorio sobre el commit base `ba396e9`, con commit renderizado `9446067`. No se abrió una nueva fase de levantamiento ni se añadieron endpoints, permisos, dependencias, migraciones o infraestructura.

La entrega cierra la experiencia de escritorio en 1366×768, 1440×900 y 1920×1080: Inicio, Reportes, seguimiento, Descargas, preferencias, Explorador, Administración, Configuración y login. La evidencia visual se generó desde la aplicación real con fixture local, no desde mockups.

## Cambios principales

### Inicio

- Se sustituyeron las tarjetas de acceso ornamental por una composición operativa con «Reportes» y «Últimas ejecuciones».
- Reportes usa la consulta existente y respeta `modoUsuarioFinal`; ejecutar abre la confirmación existente, sin lanzar automáticamente.
- Las ejecuciones usan la clasificación compartida y llevan a la ejecución concreta. No se inventaron porcentajes.
- Reportes y ejecuciones fallan, cargan y quedan vacíos de forma independiente.
- Se eliminó la búsqueda de reportes cuando solo hay un reporte; se conserva en listas mayores.
- El acceso a Crear reporte abre el modal real mediante `?crear=true`.

### Explorador de archivos

- Se conservó y completó la implementación de escritorio existente en el HEAD, alineada con la intención del parche: búsqueda local, orden por nombre/fecha/tamaño, tabla compacta, acciones secundarias y navegación por ruta.
- Carpetas primero; nombres largos y extensiones reales se conservan. No se inventan fecha ni tamaño de carpeta.
- El ZIP de carpeta solo aparece en una carpeta con archivos; las carpetas de ejecución mantienen su vista especializada de partes y no se tratan como archivos comunes.
- Eliminar es una acción secundaria, solo para el ámbito personal autorizado. La confirmación distingue archivo y carpeta y comunica el alcance recursivo.
- Descargar se bloquea solo durante la solicitud real y no promete transferencia completada.
- Búsqueda y orden se ocultan cuando no hay contenido o cuando la consulta falla; el reintento usa el `refetch` real de cada ámbito.
- Acceso denegado se clasifica por estado HTTP y no muestra reintento idéntico; error de consulta sí ofrece reintento.
- Explorador de organización separa «Carpetas de usuarios» y «Archivos de la organización»; no expone bucket, prefijo ni ruta técnica.

### Administración y seguimiento

- Los filtros usan exactamente la misma clasificación que la tabla: disponibles, incompletos, activos, fallidas, canceladas, sin registros, sin archivos, eliminadas y disponibilidad sin confirmar.
- `filasExportadas` se valida como cadena decimal; cero confirmado produce «Sin registros», no «Sin archivos».
- Una ejecución disponible solo se presenta como disponible si hay señal real de archivos (`archivosExistentes` o archivos declarados). Sin señal se muestra «Disponibilidad sin confirmar».
- El contador es del conjunto cargado. Limpiar filtros conserva el orden y no hay dos acciones de limpiar simultáneas.
- Resultados parciales usan «Resultados incompletos» como estado principal, sin badge verde de completada.
- Cancelación solicitada no se presenta como cancelación confirmada.

### Configuración

- La entrada usa mensajes breves: «Cargando configuración…», «No se pudo cargar la configuración» y «Configuración no disponible».
- Se conservan navegación lateral, secciones, formularios, validaciones, roles y persistencia existentes.
- Se retiró el porcentaje derivado del resumen de configuración; queda el recuento verificable de configuraciones listas.
- Se corrigió el hueco gris del resumen por celdas vacías.
- Los controles de Service Account de Talend se ocultan cuando Qlik Automate es el método actual; el enlace de credenciales también. No se deshabilitan capacidades reales.
- No se muestra «conectado» por sola presencia de credenciales; se mantiene el estado verificado del contrato.

### Login

- Se conserva la composición centrada con marca y el botón principal.
- Etiqueta «Correo corporativo», ayuda breve y validación local junto al campo.
- Enlace secundario «Ingresar dirección del entorno»; solo un campo visible a la vez y retorno claro al correo.
- El subtítulo cambia en modo manual.
- Error general neutro, referencia copiable y mensaje específico de sesión caducada.
- No se declara autenticación exitosa antes de la redirección real.

### Consistencia y accesibilidad

- Tablas compartidas sin mayúsculas sostenidas ni tracking innecesario.
- Estados vacíos y errores permiten omitir descripciones de relleno sin romper consumidores.
- Se mantuvieron foco visible, etiquetas accesibles, diálogos con acción Cancelar, foco inicial y cierre con Escape.
- No hay scroll horizontal en las capturas de 1366, 1440 y 1920.

## Verificación ejecutada

| Gate | Resultado |
|---|---|
| `bun run lint` | 769 archivos, sin errores |
| `bun run typecheck` | contratos, API y web sin errores |
| `bun run test:web` | 66 archivos, 321 pruebas aprobadas |
| `bun run build` | build de contratos, API y web completado; advertencia no bloqueante de chunk >500 kB |
| `verificar-estados.cjs` | 14 casos de clasificación administrativa aprobados |

## Evidencia

- 51 capturas originales en `capturas/`, dimensiones 1366×768, 1440×900 o 1920×1080.
- 5 mosaicos en `mosaicos/` con originales y rótulos.
- `MANIFIESTO.json` y `MANIFIESTO.md` incluyen SHA-256, dimensiones, perfil y escenario.
- Las capturas corresponden al árbol del commit `9446067`; no hubo cambios de código después.

## Límites verificables

- La evidencia usa fixture local. No certifica backend, base de datos, GCS, Qlik Cloud, OAuth, permisos de servidor ni transferencias reales.
- La pantalla de seguimiento del fixture no encuentra una descarga asociada para `exec-1`; por eso muestra «No tienes acceso a los resultados». Es un límite del fixture, no una validación de autorización real.
- La ejecución completa desde Inicio se verificó hasta la confirmación y el cableado del hook existente; el POST de ejecución no tiene respuesta funcional en el fixture.
- Los pendientes de hardening se detallan por separado y no se presentan como resueltos.
