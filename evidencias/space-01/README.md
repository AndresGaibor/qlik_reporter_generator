# SPACE-01 · Evidencias

## Alcance de la verificación

- **UI real:** aplicación Vite compilada por el servidor de desarrollo y abierta
  en un navegador real (WebKit headless del entorno de trabajo), no en un iframe
  sintético ni en una captura de tests.
- **Backend simulado:** `apps/web/fixtures-space.ts` intercepta las rutas HTTP y
  devuelve respuestas controladas. No se conectó a Qlik Cloud ni se movieron
  Dataflows productivos.
- **Integración real:** **no ejecutada** en un tenant de pruebas. Las llamadas
  `PUT/DELETE /api/v1/apps/{appId}/space` y el listado de espacios están
  implementadas y cubiertas por pruebas de backend con dobles; no hay evidencia
  contra Qlik Cloud en esta entrega.

## Reproducción

```bash
cd apps/web
bun x vite --config vite.config.space.ts
```

Rutas:

- `http://127.0.0.1:4525/reportes`
- `http://127.0.0.1:4525/reportes/df-1`

Escenarios por cookie:

| Cookie | Valores |
| --- | --- |
| `sp` | `normal`, `spaces-many`, `spaces-empty`, `spaces-error`, `spaces-loading` |
| `sp_detalle` | `personal`, `shared`, `noedit` |
| `sp_mov` | `success`, `slow`, `error`, `unknown`, `forbidden`, `active` |

## Matriz de permisos

| Operación | Interfaz | Backend | Efecto real |
| --- | --- | --- | --- |
| Listar destinos | Solo con sesión y tenant activo | Lista Spaces del usuario; personal solo con `ownerId` de la sesión; compartidos con `create` | No expone espacios privados de otros |
| Crear en personal | Selector “Personal” | `espacioId: null`; la copia omite `spaceId` | Copia en el espacio personal de la identidad Qlik |
| Crear en compartido | Selector de compartidos | Valida `type=shared` y `create` en el listado actual | Qlik aplica la autorización final |
| Mover a compartido | Control visible para propietario o administrador local | Valida Dataflow, tenant, destino compartido, mismo espacio y ejecuciones activas | `PUT /apps/{appId}/space`; Qlik aplica permisos |
| Mover a personal | Selector “Personal” | Destino `null` | `DELETE /apps/{appId}/space` |
| Usuario sin autorización | El metadato es texto no interactivo | El endpoint responde 403 si Qlik rechaza | No se amplían permisos locales |
| Descargas/historial | Sin cambios | Se conservan por ID de Dataflow | No se mueven archivos ni historial |

## Catálogo de mensajes

| Situación | Texto |
| --- | --- |
| Carga | `Cargando espacios…` |
| Sin destinos | `No hay otros espacios disponibles` |
| Error de consulta | `No se pudieron cargar los espacios` |
| Sin permiso | `No tienes permiso para mover este reporte` |
| Destino desaparecido | `Este espacio ya no está disponible` |
| Movimiento correcto | `Espacio actualizado` |
| Error confirmado | `No se pudo cambiar el espacio` |
| Resultado desconocido | `Cambio de espacio sin confirmar` |
| Ayuda desconocida | `Comprueba la ubicación actual del reporte antes de volver a intentarlo` |
| Ejecución activa | `No puedes cambiar el espacio mientras hay una ejecución activa` |
| Mismo espacio | `Selecciona un espacio diferente` |
| Programación | Limitación explícita: no se puede comprobar desde Qlik Report y Qlik puede eliminarla |

## Capturas

Todas las capturas fueron tomadas en viewport real. La tabla incluye dimensiones,
tamaño y hash SHA-256 abreviado.

| Archivo | Dimensiones | Bytes | SHA-256 |
| --- | ---: | ---: | --- |
| `01-crear-personal-1440x900.png` | 1440x900 | 83459 | `03096240e98c2c21` |
| `02-selector-espacios-1440x900.png` | 1440x900 | 82088 | `1d06ff29fc8c49c3` |
| `03-busqueda-espacios-1440x900.png` | 1440x900 | 79237 | `974638b1aef86551` |
| `04-crear-espacio-compartido-1440x900.png` | 1440x900 | 85093 | `de671ccb50c027d6` |
| `05-espacios-largos-1440x900.png` | 1440x900 | 83743 | `bd76f46a62a3e310` |
| `06-sin-espacios-1440x900.png` | 1440x900 | 71493 | `2dd74a7b43db5cee` |
| `07-error-espacios-1440x900.png` | 1440x900 | 71452 | `5da9985157e8b8de` |
| `08-cargando-espacios-1440x900.png` | 1440x900 | 59158 | `a78066c14319d978` |
| `09-detalle-espacio-personal-1440x900.png` | 1440x900 | 101463 | `a8d17fea801cd2c5` |
| `10-detalle-espacio-compartido-1440x900.png` | 1440x900 | 102885 | `7365ecf8db7790af` |
| `11-detalle-sin-autorizacion-1440x900.png` | 1440x900 | 97263 | `b63b005c27123ba7` |
| `12-modal-cambiar-espacio-1440x900.png` | 1440x900 | 113868 | `a128fee804a6f8bb` |
| `13-advertencia-pierde-acceso-1440x900.png` | 1440x900 | 110391 | `562bb8c06e27324d` |
| `14-advertencia-permisos-destino-1440x900.png` | 1440x900 | 120468 | `07cebf956399db52` |
| `15-movimiento-fallido-1440x900.png` | 1440x900 | 115154 | `dbaed043cd2007fa` |
| `16-movimiento-desconocido-1440x900.png` | 1440x900 | 121310 | `7289c9a77764943b` |
| `17-movimiento-sin-permiso-1440x900.png` | 1440x900 | 115719 | `8e729116901e5a18` |
| `18-movimiento-con-ejecucion-activa-1440x900.png` | 1440x900 | 116757 | `ac9878b1df6b360d` |
| `19-movimiento-en-curso-1440x900.png` | 1440x900 | 119734 | `f36a25e077d23e9e` |
| `20-movimiento-correcto-1440x900.png` | 1440x900 | 103193 | `2d7bbb0f3e566e06` |
| `21-listado-tras-movimiento-1440x900.png` | 1440x900 | 49141 | `e57a18d60a8038d1` |
| `22-crear-espacio-1920x1080.png` | 1920x1080 | 94162 | `613ec4867ba231e1` |
| `23-crear-espacio-1366x768.png` | 1366x768 | 80329 | `88a9bbf1c64f81de` |
| `24-crear-espacio-390x844.png` | 390x844 | 50614 | `b3e2355eea1d4727` |
| `25-crear-espacio-320x780.png` | 320x780 | 45582 | `26ca23d0bfaa3f61` |
| `26-espacios-largos-390x844.png` | 390x844 | 54566 | `84f0cb88c76ea95a` |
| `27-espacios-largos-320x780.png` | 320x780 | 49638 | `798e3ffa6c791246` |
| `28-mover-espacio-1920x1080.png` | 1920x1080 | 119418 | `798259419f867acd` |
| `29-mover-espacio-1366x768.png` | 1366x768 | 110724 | `3d94134f0378987e` |
| `30-mover-espacio-390x844.png` | 390x844 | 62352 | `facf9d08dca419d6` |
| `31-mover-espacio-320x780.png` | 320x780 | 52359 | `6b5ee9e780f53dc3` |
| `mosaico-space-01.png` | 1920x8925 | 534914 | `e16a857ea655587d` |
| `mosaico-movil.png` | 1000x3626 | 724357 | `5c1547693c8bf6d4` |

`mosaico-space-01.png` contiene todas las capturas. `mosaico-movil.png` agrupa
las vistas de 390 y 320 px. `mosaico.html` y `mosaico-movil.html` son las
fuentes estáticas de ambos mosaicos.

## Correspondencia con escenarios requeridos

- Crear con espacio personal: `01`.
- Crear con compartido: `04`.
- Selector abierto, búsqueda, nombres largos: `02`, `03`, `05`, `26`, `27`.
- Ausencia, error y carga de espacios: `06`, `07`, `08`.
- Detalle personal/compartido/sin autorización: `09`, `10`, `11`.
- Modal y advertencias: `12`, `13`, `14`.
- Movimiento fallido, desconocido, sin permiso, ejecución activa: `15`–`18`.
- Movimiento en curso, correcto y listado posterior: `19`, `20`, `21`.
- Resoluciones de creación: `22`–`25`; de movimiento: `28`–`31`.

## Verificaciones ejecutadas

```text
bun run lint       → OK (730 archivos)
bun run typecheck  → OK (web + api + contracts)
bun run test:web   → 294 passed (63 archivos)
bun run test:backend → 1176 passed, 6 skip, 0 fail (143 archivos, 1182)
bun run build      → OK (aviso previo de chunk >500 kB)
```

La comprobación de opacidad se realizó sobre las capturas PNG: son capturas
completas del viewport, sin fondo transparente visible; no se recortaron ni
colorearon escenarios.
