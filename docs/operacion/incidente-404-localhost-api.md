---
titulo: 404 de rutas API en localhost durante desarrollo
identificador: INC-LOCAL-API-404-001
tipo: incidente
estado: vigente
version: 1.0.0
propietario: Equipo de Desarrollo
audiencia:
  - desarrollo
  - operaciones
creado: 2026-08-03
ultima_revision: 2026-08-03
proxima_revision: 2026-11-03
fuente_de_verdad: true
confidencialidad: interna
relacionados:
  - ../../README.md
---

# 404 de rutas API en localhost durante desarrollo

## Resumen

Durante el desarrollo local, las peticiones del navegador a rutas protegidas
como `/api/reportes/`, `/api/catalogo/` y `/api/admin/configuracion/` mostraban
`404 Not Found` desde `http://localhost:3847`. El síntoma se interpretó
inicialmente como un problema de CORS.

## Impacto

La interfaz no podía cargar las páginas de reportes, catálogo, universos ni
configuración desde la pestaña abierta con `localhost`. Las rutas públicas de
salud y setup podían responder correctamente, lo que hacía el fallo parcial.

## Causa raíz

> Estado: CONFIRMADO

El navegador resolvía el alias `localhost` hacia una instancia local distinta
de la API actual para algunas peticiones. La instancia que respondía esas
peticiones conocía `/api/salud` y `/api/setup/estado`, pero no las rutas nuevas
de reportes y administración, por lo que devolvía un `404` plano.

La API correcta estaba disponible en el listener IPv6 explícito:

```text
http://[::1]:7823
```

Y el frontend Vite estaba disponible en:

```text
http://[::1]:3847
```

La misma petición probada contra `http://[::1]:3847/api/reportes/` devolvía
`401 Sesión inválida`, que confirma que la ruta existe y que el siguiente
problema era autenticación, no enrutamiento ni CORS.

## Evidencia

> Estado: CONFIRMADO

Pruebas realizadas durante el diagnóstico:

| Petición | Resultado |
| --- | --- |
| `http://localhost:3847/api/reportes/` | `404 Not Found` en el navegador |
| `http://[::1]:3847/api/reportes/` | `401 Sesión inválida` |
| `http://[::1]:7823/api/reportes/` | `401 Sesión inválida` |
| `http://[::1]:3847/api/salud` | `200 OK` |
| `http://[::1]:3847/api/setup/estado` | `200 OK` |

Las respuestas correctas incluían `Access-Control-Allow-Credentials: true` y,
cuando se enviaba origen, `Access-Control-Allow-Origin:
http://localhost:3847`. Por tanto, CORS no era la causa del `404`.

## Resolución local

> Estado: CONFIRMADO

Abrir el desarrollo local con la dirección explícita del listener correcto:

```text
http://[::1]:3847/login
```

Después se debe iniciar sesión nuevamente, porque las sesiones almacenadas en
la base anterior no aplican a la base nueva `reportes_bigquery`.

Si se desea continuar usando `localhost` en Brave, limpiar la resolución y
conexiones persistentes:

1. Abrir `brave://net-internals/#dns`.
2. Ejecutar **Clear host cache**.
3. Abrir `brave://net-internals/#sockets`.
4. Ejecutar **Flush socket pools**.
5. Cerrar la pestaña anterior y abrir de nuevo `http://localhost:3847`.

## Diagnóstico rápido futuro

Comprobar primero la ruta pública:

```bash
curl -g -i http://[::1]:3847/api/salud
```

Luego comprobar una ruta protegida:

```bash
curl -g -i http://[::1]:3847/api/reportes/
```

Interpretación:

- `200` en salud y `401` en reportes: proxy y API correctos; falta sesión.
- `404` en salud: frontend o proxy incorrecto.
- `404` solo en rutas nuevas: probablemente se está usando una instancia vieja
  de la API o una resolución incorrecta de `localhost`.
- Error de red o `502`: la API no está escuchando en `7823`.

## Prevención

> Estado: PROPUESTO

- Mostrar en la salida de desarrollo las URLs explícitas IPv4 e IPv6 que estén
  realmente disponibles.
- Añadir una comprobación de salud al arranque del frontend para alertar cuando
  `/api/salud` no responda desde el proxy.
- Evitar ejecutar simultáneamente instancias antiguas de la API en puertos o
  listeners distintos.
- Mantener el proxy Vite con una dirección local configurable, sin fijar una
  familia IP específica en el código compartido.

## Archivos relevantes

- `apps/web/vite.config.ts`: proxy `/api` hacia la API local.
- `apps/web/src/compartido/api/cliente.ts`: cliente HTTP y mensajes de error.
- `apps/api/src/app.ts`: montaje de rutas `/api`.
- `apps/api/src/entradas/bun.ts`: puerto de escucha de la API.

## Incidente relacionado: sincronización lenta del catálogo

> Estado: CONFIRMADO

El dataset `EDWH_REP` contiene 726 tablas. La implementación anterior pedía
metadata de columnas de todas ellas secuencialmente, superaba el timeout
predeterminado de 10 segundos de `Bun.serve` y terminaba en `socket hang up` en
Vite. El flujo actual lista nombres y solicita metadata solo de las tablas
seleccionadas. El servidor conserva un `idleTimeout` de 120 segundos como
protección para operaciones administrativas legítimamente largas.
