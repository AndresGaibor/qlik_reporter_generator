# Flujos de compartición

## Diagrama de entidades

```mermaid
flowchart LR
  R[Reporte] -->|Compartir reporte| RC[(reportes_compartidos)]
  RC -->|Alcance organización| O[Usuarios de la organización]
  RC -->|Alcance usuario| U[Usuario]
  R --> E[Ejecución]
  E --> F[Archivos y resultados]
  E -->|Compartir resultados| DC[(descargas_compartidas)]
  DC -->|Alcance organización| O
  DC -->|Alcance usuario| U
  R --> S[Espacio Qlik]
  S -. permisos gestionados en Qlik .-> Q[Visibilidad en Qlik]
  RC -. no hereda .-> DC
```

## Compartir un reporte

```mermaid
sequenceDiagram
  actor P as Propietario/Admin
  participant L as Listado o detalle
  participant M as Modal de acceso
  participant API as API /reportes
  participant DB as reportes_compartidos
  P->>L: Compartir o Gestionar acceso
  L->>M: Abre con recurso y contexto
  M->>API: GET /:flujoId/compartido
  API->>DB: Lee alcance y usuarios
  API-->>M: todaOrganizacion + usuarios
  P->>M: Añade/quita personas o cambia alcance
  P->>M: Guardar cambios
  alt Alcance organización
    M->>P: Confirma sustitución de accesos
  else Se revocan todos
    M->>P: Confirma revocación
  end
  M->>API: PUT /:flujoId/compartido
  API->>DB: Reemplaza permisos
  API-->>M: OK
  M-->>L: Cierra y notifica «Acceso actualizado»
```

## Compartir resultados de una ejecución

```mermaid
sequenceDiagram
  actor P as Propietario/Admin
  participant D as Detalle de descarga
  participant M as Modal de acceso
  participant API as API /descargas
  participant DB as descargas_compartidas
  P->>D: Compartir resultados
  D->>M: Abre con ejecución y propietario
  M->>API: GET /:id/compartido
  API->>DB: Lee alcance y usuarios
  API-->>M: todaOrganizacion + usuarios
  P->>M: Selecciona personas o alcance
  P->>M: Guardar cambios
  M->>API: PUT /:id/compartido
  API-->>M: OK o error de autorización
  M-->>D: Cierra y notifica
```

## Acceso general

| Opción | Quién obtiene acceso | Entidad | Acciones permitidas |
| --- | --- | --- | --- |
| Restringido | Personas seleccionadas | Reporte o ejecución | Lectura/descarga del recurso |
| Toda la organización | Todas las personas de la organización | Reporte o ejecución | Lectura/descarga conforme a permisos |

No existe una opción «Espacio compartido» en el modal. El espacio se gestiona en
Qlik y no se presenta como acceso heredado.

## Reglas y límites

- Compartir reporte no comparte ejecuciones ni archivos.
- Compartir ejecución no comparte el reporte ni otras ejecuciones.
- El propietario se conserva siempre; no se puede eliminar desde la lista.
- Los permisos administrativos no se muestran como filas editables.
- La búsqueda de personas se limita a 8 resultados sin indicador de truncado.
- El cambio a organización y la revocación total requieren confirmación.
- Un fallo 401 redirige a inicio de sesión; no deja el modal abierto.
