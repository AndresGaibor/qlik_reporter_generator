# Manifiesto de evidencias · REP-UI-04

Generado el 2026-12-07 en Chromium 154 headless (`deviceScaleFactor: 1`) y WebKit headless, con 25 reportes simulados y respuestas de red interceptadas. Cada captura se validó en el DOM antes de escribir el archivo.

| Archivo | Resolución / tipo | Estado representado | Fixture | SHA-256 |
| --- | --- | --- | --- | --- |
| `after-list-escritorio-1440x900.png` | 1440×900 | Listado aprobado en escritorio | Sí | `f0fc9d7e7edf725f4986c9a0594a7722cb94a9194edccb05c1f4682447b93da3` |
| `after-list-movil-390x844.png` | 390×844 | Móvil: nombres en varias líneas, sin depender de hover | Sí | `465b3119155bc799241eb67d9569a30945a3195a6513aaa56bf30adb1374552f` |
| `after-error-soporte-1440x900.png` | 1440×900 | Error 500: mensaje público, referencia y «Copiar»; sin detalles técnicos | Sí | `fed05ae5a231ba5d813177effc6d4d803d2358361dcca93cd320245604800686` |
| `after-navegacion-cliente-1440x900.png` | 1440×900 | Detalle abierto por navegación cliente (marca JS conservada) | Sí | `eebf55b9c40605e27876afc97872d7d0bbb6f9aea3d09ecaeeeee07e840af638` |
| `after-regreso-estado-1440x900.png` | 1440×900 | Regreso desde detalle: búsqueda `a` y página 2 conservadas | Sí | `3ad939f9a78fbbb6071e7ffeb91faf89fba231bb723810f3f5224f3b6a20e3bf` |
| `after-regreso-espacio-1440x900.png` | 1440×900 | Regreso desde detalle: filtro de espacio «Comercial» conservado | Sí | `bf874556ac9a514a9274c3eaa502629159e743ab9c9c37e425427673fbcb8ae7` |
| `after-modal-parcial-1440x900.png` | 1440×900 | Preflight con valores pero validación fallida: valores ocultos y aviso de costo desconocido | Sí | `f24a1bc35c3625805397fd03ad86471ce691a9ed5a936e2a91f5fad7514213da` |
| `arbol-chromium-escritorio.txt` | Árbol AX | Chromium 1440: `table`, `columnheader`, `row`, `cell` | Sí | `318758cfc7852dfb975623bb61783875c2a5047f5c5608a731f8148b7930b760` |
| `arbol-chromium-movil.txt` | Árbol AX | Chromium 390: `table`, `row`, `cell` y etiquetas por celda | Sí | `7332db6afff494138224811db3ec31e2418d2b4f406511bdf2e63b5f1574666f` |
| `arbol-webkit-escritorio.txt` | Árbol AX | WebKit 1440: misma estructura semántica | Sí | `7abb8cae39a1969363fe3883a2ef97c17bd9e0aebb0739c7ced91085020603b2` |
| `arbol-webkit-movil.txt` | Árbol AX | WebKit 390: misma estructura semántica | Sí | `7332db6afff494138224811db3ec31e2418d2b4f406511bdf2e63b5f1574666f` |
| `mosaico-comparativo.png` | 1700 × alto variable | Mosaico de las capturas | — | `d638aa3ca59e5f6a96730f500cc7c2f61f77f94b207bc17a6355cca9910c2db2` |
| `REP-UI-04-incremental.patch` | Parche | Cambios de esta fase sobre la base UI-03 | — | `2a07e9c79e47c2c7117fef941dba58de25a0715be0e70ba5b7837b9e94a15919` |

## Notas

- `arbol-chromium-movil.txt` y `arbol-webkit-movil.txt` son idénticos byte a byte: ambos motores serializan la misma estructura y nombres accesibles. Es una igualdad legítima, no un archivo duplicado por error. Los árboles de escritorio difieren porque cada motor asigna referencias distintas.
- La captura de listado de escritorio coincide con el estado aprobado de REP-UI-03; esta fase no cambió el diseño de escritorio.
- El error y el modal usan respuestas interceptadas; no se llamó a un backend real ni a Qlik/BigQuery.
- El DOM del error se comprobó sin `Cookie`, `hunter2`, `SELECT`, `Bearer` ni el token simulado.
- Todas las capturas de estados diferentes tienen hashes distintos.
