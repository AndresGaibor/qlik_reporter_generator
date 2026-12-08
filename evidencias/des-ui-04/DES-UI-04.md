# DES-UI-04 · Contexto, descarga directa y preferencias

## Implementado

- CSV ya no muestra advertencias de Excel ni aplica su límite. El límite y la
  validación de 1.048.575 registros quedan solo en Excel.
- Descarga directa: región compacta con total, formato/disposición aplicada,
  acción principal y «Cambiar formato». La configuración completa ya no está
  siempre visible.
- «Cambiar formato» expande formato, distribución y máximo por archivo (solo
  cuando la distribución es varios archivos), con resumen del resultado.
- Acciones separadas: «Aplicar para esta descarga», «Guardar preferencias» y
  «Cancelar». Aplicar o guardar no inicia la transferencia y actualiza la
  región compacta.
- Preferencias CSV/Excel independientes. Los campos y la validación son
  contextuales; un campo oculto no bloquea el guardado.
- Excel único incompatible se muestra como varios archivos con una explicación
  breve, sin reescribir la preferencia guardada sin autorización.
- Cantidades rápidas con tratamiento neutro; el verde sólido queda para la
  acción principal.
- Resumen de archivo único eliminado; el total de registros permanece visible.
- Resultados incompletos muestran «Resultados incompletos» como estado
  principal, con la explicación antes de la descarga.
- La configuración personalizada solo aparece cuando hay resultados
  descargables (`disponible` o `error_parcial`).
- Ejecución fallida: un título, una causa operativa segura, una sola acción
  «Volver al reporte»; sin «Compartir resultados» ni descargas inexistentes.
- Detalle móvil: resumen en una línea y acción de descarga dentro del primer
  viewport a 390 px. Metadatos en dos columnas desde 640 px.
- Listado: badges de estado compactos; pestañas en una fila con desplazamiento
  horizontal a 320 px.
- Progreso de ejecución: sin barra de ancho fijo ni porcentaje implícito; se
  mantienen indicador de actividad, estado y tiempo transcurrido.
- «Tamaño reportado» ambiguo eliminado; el tamaño visible es el de los archivos
  generados.
- Archivos existentes: título «Archivos generados en esta ejecución», una sola
  explicación y acciones ZIP ajustadas al empaquetado real.

## Pruebas ejecutadas

- `tsc --noEmit` en `apps/web`: OK.
- Suite frontend completa: 63 archivos, 307 pruebas, 0 fallos.
- Pruebas de Descargas: 8 archivos, 45 pruebas, 0 fallos.
- `biome check` sobre Descargas y el panel de ejecución: OK.
- `vite build` de producción: OK.

Cobertura específica añadida:

- CSV no muestra mensajes de Excel y al volver desde Excel desaparecen.
- Excel conserva el error de máximo y deshabilita Excel único no válido.
- Aplicar cambia la descarga sin iniciarla.
- Guardar preferencias actualiza la preconfiguración sin descargar.
- Cancelar descarta cambios pendientes.
- Preferencias ocultan campos irrelevantes y mantienen valores al cambiar de formato.
- Resultados incompletos se advierten antes de la descarga.
- Ejecución fallida sin acciones inútiles ni causa técnica arbitraria.
- Pestañas responden al teclado.

## Evidencias

12 imágenes renderizadas desde la compilación de trabajo con el fixture local
(`apps/web/fixtures-space.ts`, WebKit headless) y metadatos verificados en
`MANIFIESTO.json`:

- `01`: listado 1440.
- `02`: descarga directa con preferencias existentes.
- `03`: configuración expandida.
- `04`: preferencia Excel única incompatible con 1.284.500 registros.
- `05`: CSV único aplicado.
- `06`: preferencias sin contenedor interno y acciones unificadas.
- `07`: ejecución fallida simplificada.
- `08`: resultados incompletos antes de descargar.
- `09`–`11`: detalle 390, listado 390 y listado 320.
- `mosaico-general.png`: mosaico de todas las capturas.

## Límites

- El fixture local sirve datos simulados; no se consultaron BigQuery ni Qlik.
- Preparación persistente, progreso real de conversión y confirmación de
  transferencia siguen fuera del alcance (ver `PENDIENTES-TECNICOS.md`).
- La captura del flujo completo de ejecución (POST) sigue bloqueada por el
  fixture; no se simuló una ejecución aceptada.
- Las preferencias siguen siendo locales al navegador.
- El explorador GCS no se validó con datos reales.
