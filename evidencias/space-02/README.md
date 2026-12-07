# SPACE-02 · Evidencias

## Alcance

- **UI real:** aplicación servida por Vite y abierta en el navegador WebKit real
  del entorno, con viewport real.
- **Backend simulado:** `apps/web/fixtures-space.ts` sirve respuestas
  controladas de Spaces, Items y reportes. No se conectó a Qlik Cloud ni se movió
  un Dataflow real.
- **POC real:** **no ejecutada**. No hay tenant de pruebas ni credenciales
  autorizadas disponibles. La funcionalidad no debe habilitarse en producción
  hasta completar `docs/desarrollo/SPACE-02-POC.md`.

## Reproducción

```bash
cd apps/web
bun x vite --config vite.config.space.ts
```

Abrir `http://127.0.0.1:4525/reportes` o
`http://127.0.0.1:4525/reportes/df-1`.

Cookies de escenario:

| Cookie | Valores |
| --- | --- |
| `sp` | `normal`, `spaces-many`, `spaces-error`, `spaces-empty`, `filter` |
| `sp_detalle` | `personal`, `shared`, `unknown`, `noedit` |
| `sp_mov` | `success`, `slow`, `error`, `forbidden`, `active`, `unknown`, `unknown-reconciled` |

## Defectos cubiertos

| Defecto | Corrección | Evidencia |
| --- | --- | --- |
| SPACE-001 modal pegado al borde | `DialogoModal` compartido, grid centrado, backdrop completo, scroll bloqueado, focus trap y restauración | `10`, `27`–`30` |
| SPACE-002 verificación no autoritativa | Items por `resourceId` + `spaceId=<destino>` o `spaceId=personal`, reintentos acotados; error si no coincide | `16`, `19`, `20` y pruebas |
| SPACE-003 Personal ambiguo | `espacioTipo` tri-estado; Proyecto personal solo confirmado por Items | `09`, `08` |
| SPACE-004 errores genéricos | 401/403/400/404/409/429 conservados; ambiguos reconciliados | `14`, `15`, `16` |
| SPACE-005 recuperación volátil | pendiente persistido por tenant/reporte y acción «Comprobar espacio» | `16`–`20` |
| SPACE-006 filtro Personal | filtro lógico `__personal__`; desconocidos no se incluyen | `07`, `08` |
| SPACE-007 ubicación desconocida | `Espacio no disponible`, nunca Personal por ausencia | `07`, `09` |
| SPACE-008 capacidades | `puedeCrear`/`puedeMover`; autorización backend de propietario/admin | pruebas API |
| SPACE-010 creación parcial | copia conservada, `registroPendiente`/`ubicacionVerificada`, sin recopia | prueba UI y cliente |

## Matriz de permisos

| Operación | Regla |
| --- | --- |
| Listar espacios | Sesión y tenant; personal solo del `usuarioIdQlik`; compartidos devueltos con capacidades |
| Crear en personal | `espacioId: null`; ubicación verificada por Items `spaceId=personal` |
| Crear en compartido | `create` confirmado en el espacio; validación backend |
| Mover a compartido | Propietario o administrador local; destino compartido con `update`; Qlik decide al final |
| Mover a personal | Propietario/admin; personal confirmado en Spaces y Items; `DELETE /space` |
| Usuario operativo compartido | Sin propiedad no ve el icono y el endpoint responde 403 |
| Descargas/historial | Permanecen ligados al `appId`; no se recrean |

## Catálogo de mensajes

| Situación | Texto |
| --- | --- |
| Carga de espacios | `Cargando espacios…` |
| Creación sin destinos | `No hay espacios disponibles` |
| Movimiento sin destinos | `No hay otros espacios disponibles` |
| Error de consulta | `No se pudieron cargar los espacios` |
| Destino desaparecido | `Este espacio ya no está disponible` |
| Sin permiso | `No tienes permiso para mover este reporte` |
| Mismo destino | `El reporte ya está en ese espacio` |
| Ejecución activa | `No puedes cambiar el espacio mientras hay una ejecución activa` |
| En curso | `Cambiando espacio…` |
| Correcto | `Espacio actualizado` |
| Error confirmado | `No se pudo cambiar el espacio` |
| Resultado desconocido | `Cambio de espacio sin confirmar` |
| Acción de recuperación | `Comprobar espacio` |

## Capturas

Todas las capturas son PNG completos del viewport. Los hashes son SHA-256
completos.

| Archivo | Dimensiones | Bytes | SHA-256 |
| --- | ---: | ---: | --- |
| `01-crear-personal-1440x900.png` | 1440x900 | 71577 | `942edaca8efd87ac04f47cdbe54737770695729751dbed8f13e8cda7edf1b105` |
| `02-selector-espacios-1440x900.png` | 1440x900 | 69135 | `f1ecee4e75e3f47b91ed98a6d0ee00dbb006f280a9333f77414a702865d7117b` |
| `03-crear-compartido-1440x900.png` | 1440x900 | 74311 | `26eab67e6390fc0d4324811f18b92ac2cb4b94452eef0b84e1f591c25f32eb44` |
| `04-espacios-largos-1440x900.png` | 1440x900 | 72156 | `0be3424fcd4f7427d7669e7078eac9ae946bf07abbf616208ffb7b9e460753dd` |
| `05-error-espacios-1440x900.png` | 1440x900 | 57177 | `d66b0ffc77121a167329ab890130c410b852f48a43c510459915d4b06414f011` |
| `06-sin-espacios-1440x900.png` | 1440x900 | 58738 | `c73329dc4e58bfab6fd293a220b2871f03b85bf3b1708207280f2b054487ec42` |
| `07-listado-ubicaciones-1440x900.png` | 1440x900 | 49010 | `53383338f5338885413b220b064a98759bea7d23459df2c06186f6c5b826b935` |
| `08-filtro-personal-1440x900.png` | 1440x900 | 49035 | `13edee91c1799f9c413a7f883079ac4c8663b54f682ecd765e0b1cb019363370` |
| `09-ubicacion-desconocida-detalle-1440x900.png` | 1440x900 | 103052 | `4ea2e53340afd2796cb1f9b855998fbbedc899f0e79dccd58b4c8c9f4676e8a3` |
| `10-modal-centrado-1440x900.png` | 1440x900 | 134751 | `ebd9057d7c81a98488c8bf8dacb23b550cf8a525b71cd4034aaadfe7a544339f` |
| `11-advertencia-a-personal-1440x900.png` | 1440x900 | 139893 | `2b6ec74a799512909c8c5940779663684eb3ed54d5bad1bce07e2c7efd5a83d2` |
| `12-advertencia-a-compartido-1440x900.png` | 1440x900 | 141770 | `f5cd1cca063f7f8b4fd7ecb32be4ff3c5517b5afb2a046451fecf3f0e61eff03` |
| `13-advertencia-entre-compartidos-1440x900.png` | 1440x900 | 144115 | `cb3bbcad8ff545ef894a63b14695e008e713966f8fd7fba4c1a330b7b3ec2b03` |
| `14-error-403-1440x900.png` | 1440x900 | 138610 | `6577c2d5f23e22d0b90bc694fcbecc373d77b49086ede3c0e68088e27bb8940c` |
| `15-error-confirmado-1440x900.png` | 1440x900 | 138056 | `a47eca15a067a40bd9f34a7655aa2e84648aa79c6928c1f82211b548fd1b1a40` |
| `16-resultado-desconocido-1440x900.png` | 1440x900 | 148529 | `337f0b3a19626e1fef6052ddebb2c2cbc8917150ec7ccfc1693bb9814cfded70` |
| `17-accion-comprobar-espacio-1440x900.png` | 1440x900 | 148529 | `337f0b3a19626e1fef6052ddebb2c2cbc8917150ec7ccfc1693bb9814cfded70` |
| `18-comprobacion-no-coincide-1440x900.png` | 1440x900 | 155600 | `5a30177e8d6e1c84f011d76e4d95a82f52a4f9453d6c0cd3e91c0e499e0af7c0` |
| `19-pendiente-reconciliable-1440x900.png` | 1440x900 | 148529 | `337f0b3a19626e1fef6052ddebb2c2cbc8917150ec7ccfc1693bb9814cfded70` |
| `20-reconciliado-1440x900.png` | 1440x900 | 103193 | `2d7bbb0f3e566e067910e4d304ed968975b6a42077f33649e7a00b3fa4564e22` |
| `21-movimiento-en-curso-1440x900.png` | 1440x900 | 139893 | `086770e9cd0a1a04e1f58e69ccb79b57ff1ccaeb424680a4f75924e9ef366099` |
| `22-movimiento-correcto-1440x900.png` | 1440x900 | 103193 | `2d7bbb0f3e566e067910e4d304ed968975b6a42077f33649e7a00b3fa4564e22` |
| `23-listado-tras-movimiento-1440x900.png` | 1440x900 | 49141 | `e57a18d60a8038d1570d17bcec2dbdae69517ea2523e1fd8253ccf7911b808e8` |
| `24-sin-permiso-1440x900.png` | 1440x900 | 97219 | `e846e83a289a63318df180bd12d7ba6066228b0518207dfdeac957b30de6c802` |
| `25-crear-390x844.png` | 390x844 | 49399 | `27942851f7a2a395f07316828c3d5ffd11fb8c4d36611588082f6d6077f5bd2c` |
| `26-crear-320x780.png` | 320x780 | 44412 | `5f26d9f91ebfffbbb0b6de2ea6c074f4c1e312d52b74ec1efd01d4d4caa06ead` |
| `27-mover-1920x1080.png` | 1920x1080 | 139462 | `219a9146a3f9bdf875f3857ae22d4e537d0834ee16f0f8d7c8ba2eefa598885a` |
| `28-mover-1366x768.png` | 1366x768 | 124474 | `aa577f5489a6ff8ebd2dce4890e7c3966df82c31eb9a7e3c6da4a4ed8e87083b` |
| `29-mover-390x844.png` | 390x844 | 68110 | `e387f2a7e43417801bf1f8c1bad930df467414c00aca5d17ab0e1089c72b7c8b` |
| `30-mover-320x780.png` | 320x780 | 52647 | `943dc860c35df45f22bb9359c88f314191865bd7be5fdefc155caa6db73c7217` |
| `31-crear-1920x1080.png` | 1920x1080 | 93011 | `dd9b41f6035293133fcd7d51a4b87ef9bb66436f7d77a5c369deb255768b6d95` |
| `32-crear-1366x768.png` | 1366x768 | 79076 | `f0d4f72f1bc9b1ee3798c9b711b87725eb8a148c2d04c35d3f7ac641af3493d1` |
| `mosaico-general.png` | 1920x7009 | 1546617 | `3a7901ecc8dc05769635f17c0d3ba585907b4a1e2da5445cc836cbc3893a9139` |
| `mosaico-movil.png` | 1000x2441 | 509884 | `89856c4e725e3a96a0c00489bb99369aa0189e5ca3fb2ade550ea4fe7e9e94ff` |

## Resultados

```text
bun run lint       → OK
bun run typecheck  → OK
bun run test:web   → 298 passed (63 archivos)
bun run test:backend → 1184 passed, 6 skip, 0 fail (143 archivos, 1190 tests)
bun run build      → OK (aviso existente de chunk >500 kB)
```

## Límites

- No se verificó el tenant real, la identidad personal con PAT/OAuth/cuenta de
  servicio, las programaciones ni las conexiones.
- No se movieron Dataflows productivos.
- No se afirma exclusión atómica entre consulta de ejecuciones y movimiento:
  la comprobación es previa, no una transacción distribuida. La prueba de
  ejecución activa cubre el caso reproducible, pero queda la ventana de carrera
  entre instancias hasta completar la POC.
