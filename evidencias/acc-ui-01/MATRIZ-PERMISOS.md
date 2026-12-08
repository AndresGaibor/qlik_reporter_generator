# Matriz de permisos observada

| Acción | Propietario | Acceso directo | Acceso organización | Admin | Operativo |
| --- | --- | --- | --- | --- | --- |
| Ver ficha del reporte | Sí | Sí | Sí | Sí | Según acceso |
| Gestionar acceso del reporte | Sí | No | No | Sí | No |
| Editar en Qlik Cloud | Sí | No (solo ver) | No (solo ver) | Sí | No |
| Actualizar reporte desde Qlik | Sí (UI) | Sí (UI, hallazgo) | Sí (UI, hallazgo) | Sí | Según acceso |
| Ejecutar reporte | Sí | Sí (UI) | Sí (UI) | Sí | Según acceso |
| Cambiar espacio | Sí, con capacidad | No | No | Sí, con capacidad | No |
| Compartir resultados de su ejecución | Sí | No | No | Sí | No |
| Ver resultados compartidos | Sí | Sí | Sí | Sí | Sí |
| Descargar archivos de una ejecución | Sí | Si fue compartida | Si fue compartida | Sí | Según compartición |
| Ver administración de descargas | No aplica | No | No | Sí | No |

## Permisos disponibles en el modal

- **Restringido**: el acceso se limita a las personas seleccionadas.
- **Toda la organización**: todas las personas de la organización acceden al
  recurso conforme a los permisos aplicables.
- **Puede acceder** (reporte): permiso de lectura de la ficha del reporte.
- **Puede descargar** (resultados): permiso de descarga de la ejecución.

No hay permisos de edición, ejecución, administración o herencia configurables
desde el modal.

## Reglas reales encontradas

1. Compartir un reporte no concede acceso a sus ejecuciones ni archivos.
2. Compartir una ejecución no concede acceso al reporte ni a otras ejecuciones.
3. El propietario no se muestra en la lista de personas añadibles de descargas
   porque el backend excluye su id. En reportes, el modal no recibe
   `propietarioId`, por lo que el propietario puede aparecer en la búsqueda.
4. El acceso por espacio de Qlik es independiente de la tabla de compartición de
   la app; no se presenta como permiso heredado.
5. El backend de descargas exige propietario o administrador efectivo para leer
   y guardar la compartición.
6. El backend de reportes no exige propietario ni administrador en GET/PUT de
   `/:flujoId/compartido`; la restricción es solo de interfaz. **Hallazgo P1.**
