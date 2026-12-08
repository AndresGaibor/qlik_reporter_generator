# ACC-UI-02 — Compartición y acceso en escritorio

## Alcance

Rediseño de los diálogos de compartición de reportes y resultados, sin
cambios de autorización ni rediseño de Descargas. Base `1534ed2`.

## Cambios aplicados

1. **Composición compacta**
   - Se elimina el contenedor decorativo del icono, el subtítulo de tipo de
     recurso, la tarjeta del recurso, la tarjeta del alcance y el host del
     tenant.
   - Título, nombre completo, espacio y alcance forman un encabezado único.
   - Ancho de 640 px y altura de 583 px con acceso vacío y 656 px con tres
     personas a 1366 × 768; contexto, búsqueda, personas y acciones quedan
     visibles sin recorrer el diálogo.

2. **Acceso general**
   - Radio group compacto: «Personas seleccionadas» y «Toda la organización»,
     con Lock/Building2 sin fondos decorativos.
   - En modo organización se ocultan buscador y lista individual.
   - La consecuencia indica cuántos accesos individuales se sustituyen; si no
     hay ninguno, no inventa una sustitución.

3. **Identificación**
   - El propietario se muestra dentro de la misma lista, con etiqueta
     «Propietario», correo y «(tú)» cuando corresponde.
   - Nombre y correo admiten salto de línea; no se truncan.
   - La etiqueta de permiso repetida por fila se sustituye por una explicación
     común sobre la lista.

4. **Búsqueda**
   - El propietario se excluye por ID (`propietarioIdQlik`), no por nombre.
   - Aviso visible dentro de la lista: «Mostrando las primeras 8
     coincidencias…».
   - Un único mensaje ante fallo: «No se pudieron buscar personas.».
   - Se conservan los accesos ya conocidos si falla la búsqueda.

5. **Borrador y guardado**
   - Guardar solo se habilita con cambios válidos.
   - Añadir o quitar no genera toasts ni revocaciones inmediatas.
   - El error de guardado se muestra junto al pie, fuera del scroll, y el
     borrador se conserva.
   - Si el guardado funciona pero falla la recarga: «Acceso guardado. No se
     pudo actualizar la lista.».
   - Confirmaciones: organización, revocación total y descarte. Sin modal de
     éxito.

6. **Terminología y acciones**
   - «Compartir reporte» y «Compartir resultados» en listados, detalles y
     diálogos.
   - «Actualizar información» sustituye a «Actualizar reporte»: la acción solo
     vuelve a consultar la información; no modifica la definición en Qlik.
   - Sin acceso a resultados: «Reporte completado», «No tienes acceso a los
     resultados» y sin métricas de archivos ni botones de descarga.
   - Vacío de Compartidas conmigo: «Todavía no han compartido resultados
     contigo», sin subtítulo redundante.

## Decisiones

- No se introducen roles de editor/ejecutor: no existen en el contrato.
- «Restringido» se presenta como «Personas seleccionadas»; el contrato sigue
  usando `todaOrganizacion: boolean`.
- El contrato del reporte no expone correo del propietario. Se resuelve desde
  el directorio de usuarios; si esa consulta falla, el correo no se inventa.
- El conflicto externo sigue basado en la recarga de permisos; no hay
  resolución 409 en el contrato.

## Verificación

- `bun x tsc --noEmit`: OK.
- `bun x vitest run`: 310 pruebas, 0 fallos.
- `biome check`: OK.
- `bun run build`: OK.
- Pruebas añadidas: exclusión del propietario y aviso de límite de búsqueda.

## Evidencias

36 capturas individuales y cuatro mosaicos. Todas usan fixtures; no se declara
integración real con Qlik Cloud. Ver `INVENTARIO-EVIDENCIAS.md` y
`MANIFIESTO.md`.
