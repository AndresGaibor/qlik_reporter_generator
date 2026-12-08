# Pendientes técnicos detectados (no corregidos en esta fase)

## P1 · Tabla no responsive
- 768×1024: columnas y acciones se recortan; no hay contenedor con desplazamiento visible.
- 390×844 y 320×844: el nombre del reporte se corta a mitad de palabra y las acciones se apilan sin cabecera clara.
- 320×844: la tercera pestaña («Explorador de archivos») queda parcialmente fuera del ancho.
- Impacto: el usuario móvil no puede identificar el reporte completo ni comparar columnas.
- Evidencia: `04`, `05`, `06`.

## P1 · Contradicción en ejecución fallida
- `17-detalle-fallida`: muestra «Estado: fallida» y, debajo, «La ejecución finalizó sin archivos» / «El procesamiento terminó correctamente, pero no se generaron resultados descargables.»
- Impacto: un fallo se comunica como éxito sin resultados.
- Evidencia: `17`.

## P1 · Modal de movimiento pendiente conserva acciones incompatibles
- `24`: muestra «Cancelar» y «Cambiar espacio» además de «Comprobar espacio».
- El requisito visual pedía «Cerrar | Comprobar espacio» y ocultar «Cambiar espacio» mientras hay una operación pendiente.
- Impacto: el usuario puede iniciar otra operación sobre un estado incierto.
- Evidencia: `24`.

## P2 · Recuperación de creación falla en silencio
- Si `GET /api/reportes/creaciones/pendiente` falla, la pantalla no muestra aviso; la consulta se ignora.
- Impacto: el usuario no sabe que no pudo comprobar una creación parcial.
- Evidencia de código; no se pudo capturar porque el fixture de error no se añadió a la franja.

## P2 · Confirmación de movimiento deja el modal abierto
- `25`: después de «Comprobar espacio» el modal sigue visible con el selector y «Cambiar espacio».
- Impacto: no queda claro si la comprobación terminó y permite repetir la acción.
- Evidencia: `25`.

## P2 · Explorador sin datos no explica el estado
- `11`: la vista queda prácticamente vacía con el fixture actual.
- No se declara defecto de producto: el fixture no implementa los endpoints GCS; requiere datos reales para auditar.
- Evidencia: `11`.

## P2 · Carga inicial no evaluable en Descargas
- `15`: solo se captura la pantalla global «Verificando la configuración…».
- Impacto: no se pudo comprobar el esqueleto local de Descargas.
- Evidencia: `15`.

## P3 · Título de compartición
- El modal se titula «Gestionar acceso», aunque el contenido explica que se comparte una ejecución.
- Impacto: puede confundirse con permisos del reporte original.
- Evidencia: `08`.

## Estados no evaluados por falta de fixture
- Sesión caducada.
- Enlace/descarga expirada.
- Error al descargar.
- Error al consultar progreso.
- Cancelación solicitada/confirmada en detalle.
- Archivos incompletos/eliminados en detalle.
No se inventaron capturas.
