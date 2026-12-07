# Manifiesto de evidencias · REP-UI-03

Generado el 2026-12-07 con Chromium 154 (headless), `deviceScaleFactor: 1`, datos de prueba controlados (25 reportes simulados) y respuestas de red interceptadas. Las capturas de listado e interacciones se tomaron antes de emular zona horaria (UTC); las de la ventana de ejecución y el error se tomaron con `America/Guayaquil`. Cada captura se validó en el DOM antes de escribir el archivo; además se comprobó por SHA-256 que no hay dos archivos idénticos.

| Archivo | Resolución | Zona | Estado representado | Fixture / red interceptada | SHA-256 |
| --- | --- | --- | --- | --- | --- |
| `after-list-1920x1080.png` | 1920×1080 | UTC | Listado normal, 10 filas, tabla nativa | Sí | `4ad5615221cb15498be14d7a9f93dcb3984f0c63c574b989ffcfd061cf8f6ce4` |
| `after-list-1440x900.png` | 1440×900 | UTC | Listado normal | Sí | `cc48e8793ff086312c1ae57d73fb1c75549bd8c2392d9a9343764cba57687f8c` |
| `after-list-1366x768.png` | 1366×768 | UTC | Listado normal | Sí | `69a5304243b3be47febba79059dd208d0cad11bd872a14d45e0c3dc5e3a0036e` |
| `after-list-390x844.png` | 390×844 | UTC | Resolución reducida: filas apiladas con etiquetas de celda y tabla semántica | Sí | `75f7c087d5098d7785614f5ab47c8f74c5b6da38e15ef7720b53fdc51e40d8c0` |
| `after-fila-hover-1440x900.png` | 1440×900 | UTC | Fila con hover (`#F2F4F6`) y cursor pointer | Sí | `8b8b5564155d8e259f77e24bded3d3cb8bcfd8e44962a4a7dda26c60a0554bfb` |
| `after-nombre-completo-1440x900.png` | 1440×900 | UTC | Nombre truncado con texto completo al pasar el ratón (solo si hay truncamiento) | Sí | `fafba9382f1b3d5d82e73419a76a370437669f45bb0aac8ad13787929bcd0190` |
| `after-foco-nombre-1440x900.png` | 1440×900 | UTC | Foco de teclado en el nombre truncado + texto completo | Sí | `57788c28d8694b667018a61df560b483b08526e0cbd6eb36b58f4ad65a41a7b7` |
| `after-espacio-creador-completos-1440x900.png` | 1335×69 | UTC | Recorte: espacio y creador completos sin truncamiento | Sí | `6d2a7297b20eb5abd10beea5dc24b99ea11be29a44d4ea32c9dff82e40720cbf` |
| `after-ejecutar-hover-1440x900.png` | 1440×900 | UTC | Botón Ejecutar con hover | Sí | `0c10ce92e49300f3f8a0b61a25da0c8715a850fd6ab1ddd8a61c5b9b42be5c68` |
| `after-ejecutar-foco-1440x900.png` | 1440×900 | UTC | Botón Ejecutar con foco de teclado | Sí | `528fac2bcc8fd9145b5ff332b233a4882e41a359a6591f10d8b8280483b1b612` |
| `after-menu-acciones-1440x900.png` | 1440×900 | UTC | Menú secundario abierto: Ver detalles, Compartir | Sí | `b788bf3d8a5cc165482845d452de48c9eb62ffaf02feb245a741ebd622795823` |
| `after-navegacion-detalle-1440x900.png` | 1440×900 | UTC | Detalle alcanzado al hacer clic en zonas no interactivas de la fila (URL verificada) | Sí | `cd71ebd923bd0ad4f8ee6ab7023da3240bfec2c6b42368823d4efab1e96d212e` |
| `after-boton-primario-normal-1440x900.png` | 142×56 | UTC | Botón primario normal (`#007A37`) | Sí | `e3e65c0fb76c995f46829b826f66b8f2ac541b6c140150b020edd493b30d0635` |
| `after-boton-primario-hover-1440x900.png` | 142×56 | UTC | Botón primario con hover (`#00602C`) | Sí | `ec0861544de1f66b1bf29ff444820acdbb47645dcfb90bdc04018e993158aa47` |
| `after-boton-primario-foco-1440x900.png` | 142×56 | UTC | Botón primario con foco visible | Sí | `5f82f410954e0740f63ec377e4300dff0f97e88db48b478efb5be2bdd3365d77` |
| `after-modal-periodo-guayaquil-1440x900.png` | 1440×900 | America/Guayaquil | Período `1–30 nov 2026`, `1 GiB`, `Menos de $0,01 USD` (estimación disponible) | Sí | `335afc1a4ff3363dc388416a12dde63ca48bf69a7ab738680b76691e30bae58c` |
| `after-modal-rango-anios-1440x900.png` | 1440×900 | America/Guayaquil | Rango entre años `28 dic 2026 – 3 ene 2027` | Sí | `269ef99908210af0399851c124bdd0e34c86451652c65cd494e505925a82b22d` |
| `after-modal-sin-estimacion-1440x900.png` | 1440×900 | America/Guayaquil | Estimación no disponible, valores «No disponible» y aviso de costo desconocido | Sí | `735070c51c8d842aa8d6f1702b1b9fc6d8c172e9f3da52c1c799ec262500c674` |
| `after-error-soporte-1440x900.png` | 1440×900 | America/Guayaquil | Error 500 simulado; referencia de incidencia y detalle sanitizado | Sí | `f0131343400bd002d4296e3c8fde3210844e42a7dd58b6ad752e249befd2de74` |
| `arbol-accesibilidad-tabla.txt` | — | America/Guayaquil | Árbol de accesibilidad de la tabla (Chromium) | Sí | `f0081ff8332a9d00c16be53f16f77aa6c2bb7f9346106622ab99c3304c2abc08` |
| `mosaico-comparativo.png` | 1700×7383 | — | Mosaico de las evidencias anteriores | — | `51155b83bf122aab6ba7aa42abb1a7adc06f180ce221385933fc3d338cb26e9e` |

## Notas

- No hay imágenes idénticas: los 19 PNG tienen hashes distintos entre sí.
- La matriz de fechas se ejecutó además con `TZ` en UTC, America/Guayaquil, America/Bogota, America/New_York, Europe/Madrid y Asia/Tokyo (10 pruebas por zona, todas correctas).
- La captura de navegación usa la ruta real `/reportes/:id`; el contenido del detalle se sirvió con fixtures, no con Qlik/BigQuery reales.
- Las capturas de listado no incluyen estados de hover por ser estado base; el hover cuenta con archivos propios.
