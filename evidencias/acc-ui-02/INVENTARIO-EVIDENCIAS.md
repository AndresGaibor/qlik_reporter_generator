# Inventario de evidencias · ACC-UI-02

Todas las capturas usan el harness de fixtures (`harness/`). No son
integraciones reales con Qlik Cloud. Dimensiones y SHA-256 están en
`MANIFIESTO.json`; el manifiesto se generó después de los mosaicos.

## Compartir reporte

| Archivo | Ruta | Perfil | Escenario |
| --- | --- | --- | --- |
| `01-reporte-compartir-apertura-1366x768.png` | `/reportes/df-1` | Administrador/propietario | Apertura, sin accesos individuales |
| `02-reporte-compartir-busqueda-1366x768.png` | `/reportes/df-1` | Administrador/propietario | Búsqueda «maria», dos personas similares |
| `03-reporte-compartir-persona-agregada-1366x768.png` | `/reportes/df-1` | Administrador/propietario | María añadida al borrador |
| `04-reporte-compartir-cambios-pendientes-1366x768.png` | `/reportes/df-1` | Administrador/propietario | Dos personas, Guardar habilitado |
| `05-reporte-compartir-guardado-1366x768.png` | `/reportes/df-1` | Administrador/propietario | Toast «Acceso actualizado» |
| `06-reporte-compartir-estado-posterior-1366x768.png` | `/reportes/df-1` | Administrador/propietario | Reapertura con accesos persistidos |

## Compartir resultados

| Archivo | Ruta | Perfil | Escenario |
| --- | --- | --- | --- |
| `07-resultados-compartir-apertura-1440x900.png` | `/descargas/ejecuciones/exec-1` | Administrador/propietario | Nombre, fecha de ejecución y alcance |
| `08-resultados-compartir-busqueda-1440x900.png` | `/descargas/ejecuciones/exec-1` | Administrador/propietario | Búsqueda de personas |
| `09-resultados-compartir-persona-agregada-1440x900.png` | `/descargas/ejecuciones/exec-1` | Administrador/propietario | María añadida |
| `10-resultados-compartir-guardado-1440x900.png` | `/descargas/ejecuciones/exec-1` | Administrador/propietario | Toast de guardado |
| `11-resultados-compartir-estado-posterior-1440x900.png` | `/descargas/ejecuciones/exec-1` | Administrador/propietario | Reapertura con accesos |

## Acceso general

| Archivo | Ruta | Perfil | Escenario |
| --- | --- | --- | --- |
| `12-acceso-personas-seleccionadas-1366x768.png` | `/reportes/df-1` | Administrador/propietario | Modo personas |
| `13-acceso-organizacion-1366x768.png` | `/reportes/df-1` | Administrador/propietario | Organización, consecuencia con 2 accesos |
| `14-acceso-organizacion-confirmacion-1366x768.png` | `/reportes/df-1` | Administrador/propietario | Confirmación de organización |
| `15-acceso-regreso-restringido-1366x768.png` | `/reportes/df-1` | Administrador/propietario | Regreso a personas, lista vacía |
| `16-acceso-revocacion-confirmacion-1366x768.png` | `/reportes/df-1` | Administrador/propietario | Confirmación de revocación |
| `17-acceso-revocacion-estado-1366x768.png` | `/reportes/df-1` | Administrador/propietario | Toast de revocación |
| `18-acceso-posterior-restringido-1366x768.png` | `/reportes/df-1` | Administrador/propietario | Estado posterior sin accesos |

## Errores

| Archivo | Ruta | Perfil | Escenario |
| --- | --- | --- | --- |
| `19-error-consulta-accesos-1440x900.png` | `/reportes/df-1` | Administrador/propietario | Fallo al consultar permisos |
| `20-error-busqueda-personas-1440x900.png` | `/reportes/df-1` | Administrador/propietario | Fallo del directorio, un solo mensaje |
| `21-error-guardado-permiso-1440x900.png` | `/reportes/df-1` | Administrador/propietario | 403 junto al pie |
| `22-error-guardado-servidor-1440x900.png` | `/reportes/df-1` | Administrador/propietario | 500 y borrador conservado |
| `23-sesion-caducada-1440x900.png` | `/login` | Administrador/propietario | 401 redirige a inicio de sesión |

## Identificación y perfiles

| Archivo | Ruta | Perfil | Escenario |
| --- | --- | --- | --- |
| `24-propietario-no-buscable-1440x900.png` | `/reportes/df-1` | Administrador/propietario | Búsqueda «ana» sin propietario |
| `25-busqueda-limite-1440x900.png` | `/reportes/df-1` | Administrador/propietario | Aviso de 8 coincidencias |
| `25b-busqueda-limite-1366x768.png` | `/reportes/df-1` | Administrador/propietario | Aviso a 1366 |
| `26-perfil-propietario-operativo-1440x900.png` | `/reportes/df-1` | Propietario operativo | Acciones permitidas |
| `27-perfil-usuario-compartido-1440x900.png` | `/reportes/df-1` | Usuario compartido | Sin compartir, solo lectura |
| `28-perfil-administrador-1440x900.png` | `/reportes/df-1` | Administrador | Información técnica |
| `29-perfil-sin-acceso-resultados-1440x900.png` | `/reportes/df-1/ejecuciones/exec-1` | Usuario sin acceso | Reporte completado sin archivos |
| `34-descargas-compartidas-vacio-1440x900.png` | `/descargas?vista=compartidos` | Usuario compartido | Vacío sin texto redundante |

## Administración de descargas

| Archivo | Ruta | Perfil | Escenario |
| --- | --- | --- | --- |
| `30-administracion-descargas-1440x900.png` | `/descargas/administracion` | Administrador | Primer usuario, estados mixtos |
| `30b-administracion-estados-y-usuarios-1440x900.png` | `/descargas/administracion` | Administrador | Segundo usuario, activas/fallidas |
| `31-administracion-descargas-1920x1080.png` | `/descargas/administracion` | Administrador | Densidad a 1920 |
| `32-administracion-vacia-1440x900.png` | `/descargas/administracion` | Administrador | Estado vacío |
| `33-administracion-error-1440x900.png` | `/descargas/administracion` | Administrador | Error con Reintentar |

## Mosaicos

- `mosaico-compartir-reporte.png`: apertura, búsqueda, borrador, guardado y
  estado posterior.
- `mosaico-compartir-resultados.png`: identificación, búsqueda, borrador,
  guardado y estado posterior.
- `mosaico-acceso-errores.png`: acceso general, confirmaciones, errores y
  perfiles.
- `mosaico-administracion.png`: administración, estados y vacío/error.

Los mosaicos se generaron antes del manifiesto definitivo.
