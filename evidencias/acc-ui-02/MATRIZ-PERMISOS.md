# Matriz de permisos observada · ACC-UI-02

Observación de interfaz con fixtures. No sustituye la verificación de
autorización del backend.

| Perfil | Compartir reporte | Compartir resultados | Actualizar información | Ver descargas | Administración de descargas |
| --- | --- | --- | --- | --- | --- |
| Propietario operativo | Sí | Sí, si es propietario de la ejecución | Sí | Sí | No |
| Administrador | Sí | Sí | Sí | Sí | Sí |
| Usuario compartido | No | No | Sí, solo recarga | Sí | No |
| Usuario sin acceso a resultados | No aplica | No | No aplica | Sin archivos | No |

## Reglas de interfaz

- Compartir reporte y compartir resultados son acciones distintas.
- El propietario de un reporte no puede añadirse como acceso individual.
- El propietario de una ejecución no puede añadirse como acceso individual.
- El propietario no se puede quitar desde la lista.
- «Toda la organización» oculta la lista individual y sustituye los accesos
  individuales al guardar.
- Volver a personas seleccionadas deja la lista vacía; no restaura accesos
  anteriores.
- La revocación total no elimina propiedad ni permisos administrativos.
- Sin acceso a resultados no se muestran botones de descarga ni métricas de
  archivos.

## Límites

- La autorización de `GET/PUT /api/reportes/:flujoId/compartido` no valida
  propietario o administrador en backend. La restricción observada es de
  interfaz. **P1.**
- «Actualizar información» solo vuelve a consultar las fuentes; no modifica la
  definición del reporte.
- El correo del propietario de un reporte no está en el contrato; se resuelve
  desde el directorio y puede faltar si esa consulta falla.
- El modo usuario final no cambia estas reglas.
