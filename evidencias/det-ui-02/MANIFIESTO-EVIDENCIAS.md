# Manifiesto de evidencias · DET-UI-02

Motor: WebKit headless · deviceScaleFactor 1 · zoom 1 · timezone UTC.
Datos: fixtures interceptados. No se hicieron llamadas reales a Qlik/BigQuery/GCS.
Commit base: `3430bf1`.

| Archivo | Dimensiones | Escenario | SHA-256 |
| --- | --- | --- | --- |
| `mosaico.png` | 1800×2488 | Mosaico de capturas | `19960d4895e96bdca915a7f994e9aea28fc8a879167bae620b02a77f2160aab3` |
| `actualizacion-correcta-1440x900.png` | 1440×900 | Actualización completa, toast de éxito y datos conservados. | `c9e7d7c380a2f9c8d6454f1f59a33ed41a607f2a882c093c366b93101e228e98` |
| `actualizacion-fallida-1440x900.png` | 1440×900 | Fallo total, toast rojo, aviso persistente y regiones con datos previos. | `1e7554e15052301d1d0d562f71091845f64ecabc4a8f88f07e26b23ea531d2ae` |
| `actualizacion-parcial-1440x900.png` | 1440×900 | Actualización parcial, toast ámbar y región de estimación conservada. | `fc7557bc9cfe37d1c1300941ddd870aee7a06f83cb22fb61a1d2f83f96d879a0` |
| `cancelacion-pendiente-1440x900.png` | 1440×900 | Cancelación solicitada con ejecución aún activa. | `85f7bcd72cd234829fa6fe96d1ce0325ed83d8c89f9e29b4844e7c67343c7d39` |
| `encabezado-escritorio-1366x768.png` | 1366×768 | Encabezado 1366×768 con cinco acciones visibles. | `c2ececa7fd4df04396285e9e2487600a23318a80d1db06c67f41269248b402d3` |
| `encabezado-escritorio-1920x1080.png` | 1920×1080 | Encabezado 1920×1080 con cinco acciones visibles. | `b389bde2012d910ed01f72298c8570aa5a55c5c38d8a6f7b4f24e3306634dfc0` |
| `encabezado-movil-320x780.png` | 320×780 | Encabezado 320 px; acciones en filas intencionales. | `62a3b65c0e86a770a66cbc48b4d3332f8309011d5539bc5b8d5bfcee16f470a4` |
| `encabezado-movil-390x844.png` | 390×844 | Encabezado 390 px; acciones en filas intencionales. | `ff0b758bcdb612eb99512b90820f7389e622cba7c09a279dbab41845cc4d9bb3` |
| `encabezado-nombre-largo-1440x900.png` | 1440×900 | Nombre largo sin comprimir el título. | `def7d671cae401d71013c3be271a7ab254e6512f035d25e298764ffe257060d7` |
| `error-401-sesion-1440x900.png` | 1440×900 | Sesión caducada: redirección real al login con aviso. | `91c27e0f097468e192cf966d6ef56e5360dd9056296f2879ff95e51f16134419` |
| `error-403-1440x900.png` | 1440×900 | Error 403 con icono de acceso y acción de regreso. | `dd4e22dd8de5cfa81bf5fd7f071e0866ae096799ea95ca5c63378511b6f34ff4` |
| `error-404-1440x900.png` | 1440×900 | Error 404 con icono de recurso no encontrado. | `38118600a31b6361a8fbaa5ae8e81281f8df259d212139da234f8bebc5f3068f` |
| `error-500-1440x900.png` | 1440×900 | Error de servidor con reintento y referencia. | `ba8faa9889c33dbc3bd357efb77999406efa887ec57f147944908108eaec5e29` |
| `estimacion-desactualizada-1440x900.png` | 1440×900 | Estimación previa conservada y marcada como potencialmente obsoleta. | `7df51fa644db24e9cb14caca6d3edf3ac9f273c805f8b5591afc3d71b2ed1c8c` |
| `estimacion-en-curso-1440x900.png` | 1440×900 | Recalcular en curso: «Calculando…». | `223364b5c66a0646be1676e1ddf27a31a465308e6ae3ae3de338991ee7f96f52` |
| `historial-archivos-eliminados-1440x900.png` | 1440×900 | Resultado «Archivos eliminados». | `b30f1444eea38ff612fe5878efea38d4ff2ac35d86273d47b33a178e557e87d2` |
| `historial-descargas-cargando-1440x900.png` | 1440×900 | Consulta de descargas en curso: «Consultando archivos…». | `0bcd23b90257ca6b794e7708cf108e96bc5f71c0717733370ef2cf66020028d2` |
| `historial-disponibilidad-desconocida-1440x900.png` | 1440×900 | Ausencia de descarga no se interpreta como falta de permisos. | `0ad980ab19645e095e81d412ce2197d565350f953b8594ad4b4da17d1db9f60d` |
| `historial-error-descargas-1440x900.png` | 1440×900 | Error al consultar descargas, con detalle en la fila. | `53de0117f6133caeb294c88f03d5d4ef1ff677b59b3faab3920e85271f85afb3` |
| `historial-normal-1440x900.png` | 1440×900 | Historial normal con indicadores discretos. | `24e9642767ea03a5c1f6bdd96d28e2b22d7360dbd6bfb0d1b3d77c4df98ff672` |
| `historial-normal-expandido-1440x900.png` | 1440×900 | Fila expandida con información secundaria. | `5004d36d2f3da1efa2c461441f09defa24b7469d67a8613774ebb491c49e7463` |
| `historial-sin-archivos-1440x900.png` | 1440×900 | Ejecución que no generó archivos. | `a02612c5147867c443cbbbaed6f6de8623393a754efdeddd6c9436bc6b2de4fd` |
| `historial-sin-registros-1440x900.png` | 1440×900 | Ejecución completada sin registros. | `d4fe57cf9989268a9c6ef66553526be76a605edab83f8e54dac4878c52c3a27f` |
| `historial-sin-registros-expandido-1440x900.png` | 1440×900 | Fila sin registros expandida con explicación. | `50b9745c80137fcc137e1324181fae94faf131465690d3d8bff02ae1c3a76c9f` |
| `historial-vacio-1440x900.png` | 1440×900 | Historial realmente vacío, sin carga ni esqueletos. | `372462805e02731d22aab4ad33f6387996c81ff9616647f74f72783cda85698f` |
| `operativo-sin-tecnica-1440x900.png` | 1440×900 | Perfil operativo sin pestaña de información técnica. | `599476b905777a8c189a228cf33214c7eb11ca3ac70cad6df73415e92211b8fa` |
| `perfil-compartido-1440x900.png` | 1440×900 | Perfil compartido; «Ver en Qlik Cloud» y sin gestión. | `81952d8887c539853cc1d2fc7e368166587ccec4dc3aff7ed878a2a5ff334dec` |
| `resumen-campos-1440x900.png` | 1440×900 | Campos expandidos mediante encabezado neutro. | `2857dbc84a52528a7b558a945390eb53169718cf98e797b5b0ed6886b81562b5` |
| `resumen-filtros-1440x900.png` | 1440×900 | Filtros expandidos mediante encabezado neutro. | `18f8cb5d9c43bd138adb06ddcc50bec0763e1840b4eebf5408fddf76cba95c9b` |
| `resumen-fuentes-1440x900.png` | 1440×900 | Fuentes expandidas mediante encabezado neutro. | `f382147611a8b072dc9622fc34ba2d10ac6942a9dcca58771be17683d1bcfe7b` |
| `resumen-normal-1440x900.png` | 1440×900 | Resumen normal y encabezado de escritorio. | `07939992df1821dfd43eed195c4eb02202a8067144a518deccd4a8839abdd18c` |
| `tecnico-autorizado-1440x900.png` | 1440×900 | Información técnica visible para administrador autorizado. | `5bf32cf9bebb005beb9648163dd428a02ba56405f0c297916489ce778a1a6110` |
| `vista-previa-1440x900.png` | 1440×944 | Vista previa con datos orientativos y scroll local. | `90ee34b71dcabd98262241a7e103cf0587b38133b5cf8c61840fb1a7942f1a4b` |
| `vista-previa-error-1440x900.png` | 1440×900 | Error controlado de vista previa. | `997c7a56d2f6136a058afea82f337335f89546d54b9f1a3426d5389cbc795604` |
| `vista-previa-sin-registros-1440x900.png` | 1440×962 | Vista previa sin filas. | `28e677ca19ee4c5df78de6486d3fae3c8cd4ddd82d1628a788426aab6a40416d` |
## Validación del harness

- Cada captura esperó el texto del escenario antes de disparar el screenshot.
- Los cuatro casos de DET-025 se validaron además así:
  - historial vacío: pestaña Historial seleccionada, sin esqueletos, texto «Todavía no hay ejecuciones».
  - sin registros: resultado «Sin registros».
  - sin registros expandido: `aria-expanded` y texto «no devolvió datos».
  - actualización fallida: toast final visible, botón «Actualizar reporte» restaurado, sin esqueletos.
- Los estados de actualización se capturaron después de que el botón volviera a «Actualizar reporte».
- `scrollWidth == innerWidth` comprobado a 320, 390 y 1440 px.

## Límites

- Chromium no está instalado en el host; no se pudo capturar con ese motor.
- La denegación explícita de archivos no es representable con el contrato actual; se usa «Disponibilidad no confirmada».
- El retorno al reporte tras OAuth no está soportado por el flujo actual.
