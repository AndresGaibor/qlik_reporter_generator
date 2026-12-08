# ACC-UI-01 · Gestión de acceso y cierre menor de Descargas

## Alcance

Fase de auditoría y evidencias de acceso, permisos y compartición, más los
refinamientos menores aprobados para Descargas. No se modificaron reglas de
autorización ni la arquitectura de ejecución/exportación.

## Refinamientos de Descargas

- Preferencias: etiqueta «Formato predeterminado»; «Formato» se conserva en
  Configurar descarga.
- Solo se muestra la configuración del formato activo.
- Excel único usa «Un solo archivo, cuando sea posible».
- Etiqueta «Máximo de registros por archivo»; cantidades rápidas en una fila.
- Seguimiento: «Registros exportados» y «Archivos»; sin «Métricas reportadas
  por el procesamiento del reporte».
- Cancelada: sin mensaje de métricas inexistentes; disponibilidad de parciales
  expresada como no confirmada.
- Fallida: una sola acción «Volver al reporte».
- Archivos originales con chevron accesible; cantidad no repetida en el resumen.
- Acciones principales identifican CSV/Excel y ZIP cuando corresponde.

## Hallazgos principales de acceso

1. **El endpoint de compartir reportes no valida propietario ni administrador**
   en `PUT /api/reportes/:flujoId/compartido`. La UI sí oculta la acción, pero
   un usuario autenticado de la organización podría modificar el acceso
   conociendo el flujoId. El `GET` del mismo recurso tampoco restringe lectura.
2. La compartición de descargas sí valida propietario o administrador efectivo.
3. El modal de reporte no envía `propietarioId`, por lo que el propietario puede
   aparecer como persona añadible.
4. «Actualizar reporte» se muestra a usuarios con acceso compartido; no se
   encontró un permiso independiente de edición en la UI.
5. El acceso por espacio de Qlik no se replica ni se muestra como permiso
   heredado dentro del modal; la compartición de la app es aditiva y separada.
6. Los permisos disponibles son de lectura/descarga; no existen roles de edición
   o ejecución configurables desde la app.
7. No hay límite visible al truncar la búsqueda de personas a 8 resultados.
8. El error de lista de usuarios se muestra dos veces en el modal.
9. El error de guardado queda al final del área desplazable, no junto al pie.
10. Sin acceso a resultados, el seguimiento aún muestra cantidad de archivos y
    tamaño de los resultados.
11. Los correos largos se truncan en la lista de personas; la identificación
    depende del nombre.

## Evidencias

36 capturas de escritorio en `evidencias/acc-ui-01`, con manifiesto validado
después de los mosaicos. Cubren:

- Flujo de acceso a reporte: inicial, búsqueda, selección, organización,
  confirmación y estado posterior.
- Flujo de acceso a resultados: inicial, búsqueda, selección, organización,
  confirmación, guardado, revocación, errores y sesión expirada.
- 1366×768, 1440×900 y 1920×1080 para ambos diálogos.
- Perfiles propietario, compartido, administrador, operativo y propietario no
  administrador.
- Listados compartidos, administración y estados vacíos.
- Refinamientos de Descargas.

## Pruebas

- `tsc --noEmit`: OK.
- Frontend: 63 archivos, 308 pruebas, 0 fallos.
- `biome check`: OK.
- `vite build`: OK.

## Límites

- No se modificaron reglas de autorización.
- El conflicto de actualización y el error 404 de recurso existen en código pero
  no se provocaron con el fixture.
- El recorrido continuo de ejecución sigue bloqueado por el fixture POST.
