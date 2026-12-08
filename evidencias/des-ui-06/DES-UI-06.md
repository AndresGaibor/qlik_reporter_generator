# DES-UI-06 · Simplificación contextual de Descargas

## Implementado

- Un único selector de formato en Preferencias y en Configurar descarga. Solo
  se muestra la configuración del formato seleccionado; se eliminó
  «Configuración a editar» y las secciones simultáneas CSV/Excel.
- Preferencias: elegir CSV o Excel determina el formato predeterminado al
  guardar y la configuración visible. Los valores del otro formato se conservan
  internamente.
- Se conserva el último valor válido de cada máximo; un campo oculto inválido no
  bloquea el guardado ni se descarta silenciosamente.
- CSV único muestra solo formato y distribución. CSV por partes añade máximo y
  cantidades rápidas, sin límites ni avisos de Excel.
- Excel único no muestra máximo. Excel por partes muestra máximo, cantidades
  rápidas y el límite de 1.048.575 junto al campo.
- Acciones de preferencias: Restablecer, Cancelar y Guardar cambios. Feedback
  «Preferencias guardadas» temporal; no descarga archivos.
- Configurar descarga mantiene la casilla «Usar esta configuración en futuras
  descargas», desmarcada inicialmente. Aplicar no inicia descargas ni modifica
  preferencias salvo que la casilla esté marcada.
- Selector visual de formato con iconos Lucide (FileText, FileSpreadsheet) y de
  distribución (File, Files), manteniendo etiqueta textual, radio group, foco y
  navegación por teclado. «Configurar descarga» usa Settings2.
- Acción principal con formato explícito: «Descargar CSV», «Descargar CSV
  (.zip)», «Descargar Excel», «Descargar Excel (.zip)»; parciales mantienen
  «Descargar resultados disponibles».
- «Archivos originales» se pliega cuando existe descarga personalizada y usa
  «Descargar originales (.zip)». Se eliminó la explicación redundante.
- El total de registros queda en el resumen («Registros de la ejecución»); en
  parciales la descarga muestra «Registros disponibles: sin confirmar».
- Seguimiento: un título de estado principal, sin IDs internos ni mensajes de
  backend. Cancelación usa «Cancelación solicitada». Completada distingue acceso
  («Ver descargas») de falta de acceso. Cancelada se titula «Ejecución
  cancelada». Fallida unifica título, motivo seguro y acciones operativas; el
  diagnóstico y worker quedan dentro de «Ver detalles técnicos».

## Evidencias

22 imágenes en `evidencias/des-ui-06` (21 capturas + mosaico), manifiesto sin
duplicados. Incluyen preferencias CSV/Excel único y por partes, 3.000.000 y
500.000, conservación al cambiar formato, guardado sin descarga, configuración
puntual, incompatibilidad de Excel único, descarga directa, originales plegados
y desplegados, parciales, móvil 320/390, completada con y sin acceso, cancelada,
fallida y preferencias de usuario operativo sin permisos administrativos.

## Pruebas ejecutadas

- `tsc --noEmit`: OK.
- Suite frontend: 63 archivos, 308 pruebas, 0 fallos.
- `biome check`: OK.
- `vite build`: OK.

## Límites

- El contrato no expone registros disponibles en `error_parcial`.
- No hay progreso persistente ni confirmación de transferencia.
- Preferencias locales al navegador; no se sincronizan.
- El recorrido continuo de ejecución sigue bloqueado por el fixture POST.
