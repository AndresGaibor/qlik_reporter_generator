# Pendientes técnicos · ACC-UI-01

## Autorización y aislamiento

| Hallazgo | Impacto UX/seguridad | Prioridad | Responsable |
| --- | --- | --- | --- |
| `GET/PUT /api/reportes/:flujoId/compartido` no valida propietario ni admin | Un usuario autenticado de la organización podría leer o modificar permisos conociendo el flujoId | P1 | Backend autorización |
| El modal de reporte no recibe `propietarioId` | El propietario puede aparecer en la búsqueda de personas y ser añadido como acceso individual | P2 | Frontend acceso |
| «Actualizar reporte» visible para usuarios con acceso compartido | La UI ofrece una acción que puede no estar autorizada; el backend debe confirmar/rechazar | P2 | Frontend/backend reportes |
| Espacio Qlik y compartición de app no se unifican | No se muestra acceso heredado del espacio; el usuario no sabe por qué ve un reporte | P2 | Producto/permisos |
| Sin roles de edición/ejecución configurables | Solo existe acceso/descarga; no se puede expresar permiso de ejecución independiente | P3 | Producto/backend |
| Sesión 401 redirige a login antes de mostrar error del modal | El mensaje 401 del modal es inalcanzable; el usuario pierde el borrador | P3 | Frontend/API |

## Búsqueda y estados

| Hallazgo | Impacto UX | Prioridad | Responsable |
| --- | --- | --- | --- |
| La búsqueda de personas se trunca a 8 sin indicador | El usuario puede creer que no existen más coincidencias | P2 | Frontend acceso |
| El error de usuarios aparece dos veces | Ruido visual y lector de pantalla duplicado | P3 | Frontend acceso |
| El error de guardado queda al final del scroll | Puede pasar desapercibido tras una lista larga | P2 | Frontend acceso |
| Correos largos se truncan en la lista de personas | La identificación depende del nombre | P3 | Frontend acceso |
| Metadatos de archivos visibles sin acceso | Un usuario sin acceso ve cantidad y tamaño de resultados | P2 | Backend/permisos |
| El propietario aparece como persona añadible en reportes | Riesgo de permiso redundante o confuso | P2 | Frontend acceso |
| No hay historial de cambios de permisos | No se puede auditar quién cambió el acceso desde la UI | P2 | Backend/producto |
| No hay «solicitar acceso» | Usuarios sin acceso no tienen un flujo de petición | P3 | Producto |

## Descargas y ejecución (heredados de DES-UI-06)

| Hallazgo | Impacto UX | Prioridad | Responsable |
| --- | --- | --- | --- |
| Sin registros disponibles en `error_parcial` | No se puede confirmar cantidad descargable | P1 | Backend/contratos |
| Sin progreso persistente de conversión | No hay avance real | P1 | Backend/exportaciones |
| Sin preparaciones recuperables | Repetir descarga vuelve a generar | P2 | Backend |
| Confirmación de transferencia ausente | Solo se conoce la solicitud | P2 | Backend/frontend |
| Preferencias locales al navegador | No viajan entre equipos ni cuentas | P2 | Backend/preferencias |
| Integridad CSV/XLSX | Riesgo de ceros, fechas y decimales | P1 | Backend/exportaciones |
| Recorrido continuo de ejecución | Fixture POST no completó la secuencia | P3 | QA/UI |

No se modificaron reglas de autorización en esta fase.
