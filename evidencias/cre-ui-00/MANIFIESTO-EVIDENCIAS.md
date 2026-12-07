# Manifiesto de evidencias · CRE-UI-00

Motor: WebKit headless · deviceScaleFactor 1 · zoom 1 · timezone UTC.
Datos: fixtures interceptados. Sin llamadas reales a Qlik, BigQuery o GCS.
Commit de referencia: `7f94a64`.

| Archivo | Dimensiones | Escenario | SHA-256 |
| --- | --- | --- | --- |
| `00-estado-inicial-1440x900.png` | 1440×900 | Modal recién abierto; entorno activo, selector vacío y acción deshabilitada. | `5a6899042d386e84d8ef4c45591c0dbe97861c8855f506e22a3694e7dcfcebea` |
| `01-selector-plantillas-1440x900.png` | 1440×900 | Selector de plantilla abierto con búsqueda y tres opciones. | `54d9dab7d38e1727cc0f21074b11e4c8b051af5bad3c98f1233c70f8c415eaea` |
| `02-selector-sin-resultados-1440x900.png` | 1440×900 | Búsqueda sin coincidencias en el selector. | `7be9e26ccfedab87b8b53e0b83bb1b18e73b3bdef5326ec3330570a90a5eae5f` |
| `03-seleccion-completada-1440x900.png` | 1440×900 | Plantilla larga seleccionada y nombre sugerido. | `d0ce85178e6c52f3a516a76e2fe3ff818854ef950275840faa50d5801ea387dd` |
| `04-validacion-nombre-obligatorio-1440x900.png` | 1440×900 | Nombre vacío tras interacción; error obligatorio. | `583f705e05df828d9af602f24391412c445649912f7050ef05e77e75c3199650` |
| `05-validacion-nombre-largo-1440x900.png` | 1440×900 | Nombre de 256 caracteres; error de longitud. | `7806aca076fd5e9bf511e9393d5b9d6b80b108347ac55f99bd27bbff5aeaed76` |
| `06-formulario-completo-1440x900.png` | 1440×900 | Formulario listo para crear. | `c0cdee437ea6b9d7aae56e48a9883e04a7665a053e25abd2e06fc9f351eb5ae5` |
| `07-creacion-en-curso-1440x900.png` | 1440×900 | Solicitud en curso; botón «Creando reporte…». | `7f9fa14ce49fd99ac18cc4bc1febd8e7ec5273f1d80b9e04a71c67aa3bb0697e` |
| `08-creacion-correcta-1440x900.png` | 1440×900 | Éxito con ventana de editor bloqueada; vista de confirmación y apertura manual. | `fa7fe08cfc5471f08f61c9431dce4f932032470a1a1dce7a37125378014f3a36` |
| `09-error-creacion-1440x900.png` | 1440×900 | Error 500 de creación dentro del modal. | `92bc4a7934cbd9f458613b3cc9a604c5a2e621fb7c7cb1b83e868c31d3bac0ae` |
| `10-plantilla-no-disponible-1440x900.png` | 1440×900 | Plantilla dejó de estar disponible durante la creación. | `13cb4fd150bb8b79fea8beb4d427e62950a57eed2e1f5d0a3982796997621500` |
| `11-resultado-desconocido-1440x900.png` | 1440×900 | Timeout 504; creación no confirmada y actualización del listado. | `90a7f177057b9c6de3329c6ff69a7cb79d7d2ea56f0c76c0df985c525c10eec6` |
| `12-sin-permisos-1440x900.png` | 1440×900 | Respuesta 403 al crear; mensaje de permisos. | `8b9f3306c88c64217c576a90c816b7760ef1afc8703f3dcc84e4509085324313` |
| `13-sin-plantillas-1440x900.png` | 1440×900 | Entorno sin plantillas configuradas/disponibles. | `ae1cd670af85d6d0c63b8766f31b88dadbebe920224f0b8951300b168d465e01` |
| `14-cargando-plantillas-1440x900.png` | 1440×900 | Consulta inicial de plantillas en curso con esqueletos. | `e89f402f366b0016217bfa447c9ac2be444bcee99136bf6ca77ef4ed17f3c798` |
| `15-error-plantillas-1440x900.png` | 1440×900 | Error al consultar plantillas; reintento y cierre. | `06cef1c5f329e122e0d72497f82c124629b1078bcf5f4c6a03e15143c8d93c1f` |
| `16-una-plantilla-prefill-1440x900.png` | 1440×900 | Única plantilla autoseleccionada y nombre sugerido. | `25429782661604d44156ff902a351ce882be7bd1fd7ea9154f5afc813388a4b5` |
| `17-opciones-largas-1440x900.png` | 1440×900 | Selector con seis opciones y nombres largos. | `1681015f5ea52e8540437c6c9239d8e4f583c73f2b0508e9410704c73412c39c` |
| `18-sin-entorno-1440x900.png` | 1440×900 | Sesión sin entorno activo; creación bloqueada. | `ffa5697a6bd82a51535ab7576bcd5fa1530bdc2fbec4b0ec026b7d75ca1bdaae` |
| `19-cancelacion-formulario-1440x900.png` | 1440×900 | Formulario cancelado; modal cerrado y listado sin cambios. | `3462d54afef2967db5720364bcb76b63fb73c44c7dceb009b5f607d80cd29bbf` |
| `20-modal-1920x1080.png` | 1920×1080 | Modal inicial a 1920×1080. | `1d6f00676caa186e6aa88a7f8da9156c7b096d3ad36544b1a3c1ed476950bed6` |
| `21-modal-1366x768.png` | 1366×768 | Modal inicial a 1366×768. | `fda5c5618437e363d8d14fc7738837f8b69d10902ced359088aefc2a5a141a1d` |
| `22-modal-768x1024.png` | 768×1024 | Modal inicial a 768×1024. | `0b5d5f8ed0b3f493143c7121092f14ca851282c06c4563141ca46850480799d4` |
| `23-modal-390x844.png` | 390×844 | Modal inicial a 390×844. | `93fc844f2c38ef271b9355eb83cf175d2789a83f2143c0488b8651cd6fb6db90` |
| `24-modal-320x780.png` | 320×780 | Modal inicial a 320×780; se observa compresión de la barra de acciones. | `044e11a63a0deddf4a8321090fd4fb835823ace1f91ddeb61d3a56899f1276f1` |
| `mosaico-estados.png` | 1800×1307 | Mosaico de validaciones, errores, vacíos, carga y cancelación. | `3e55ac1edb4be5501261c955f45fd41113cdb4655467cd7b9b35e5ac287d57a1` |
| `mosaico-flujo.png` | 1800×1200 | Mosaico del flujo: inicio, selector, selección, formulario, progreso y éxito. | `328267c8c6a12e4b0b6bc1acbdff464f6fb2229874e102e79e27b82a0ae50036` |
| `mosaico-resoluciones.png` | 1800×1760 | Mosaico comparativo de resoluciones. | `4d51f96e060cf32f38aa76e589c8e3ec3ca962cdb4982a3157c63afeae202330` |

## Validación

- Todas las capturas se generaron después de esperar el texto/estado esperado.
- Se comprobó que el modal estuviera presente cuando correspondía.
- Se comprobó `scrollWidth == innerWidth` en 320, 390, 768, 1366, 1440 y 1920 px.
- Se rechazaron y regeneraron capturas vacías o con modal ausente.
- Sin hashes duplicados entre archivos.
- Validación de píxeles por muestreo: todas las imágenes tienen contenido y dimensiones reales.
- Los mosaicos se regeneraron con imágenes embebidas para evitar carreras de carga.

## Límites

- Chromium no está disponible en este host; las capturas son WebKit.
- No se probó la apertura real del popup/editor de Qlik.
- Los fixtures representan escenarios; no son datos productivos.
- La ventana emergente se simuló bloqueada para obtener la vista de éxito con fallback.
