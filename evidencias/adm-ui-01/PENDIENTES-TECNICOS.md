# Pendientes técnicos · ADM-UI-01

| Pendiente | Impacto UX | Prioridad | Responsable |
| --- | --- | --- | --- |
| `GET/PUT /api/reportes/:flujoId/compartido` sin validación de propietario/admin | Lectura o sobrescritura de accesos | P1 | Backend/autorización |
| Metadatos de resultados accesibles sin autorización suficiente | Ocultarlos en UI no resuelve el acceso | P1 | Backend/permisos |
| Endpoint administrativo devuelve el arreglo completo sin búsqueda, filtros ni paginación | La UI filtra localmente; crece mal con muchas ejecuciones | P1 | Backend/descargas |
| Total global no informado | La paginación muestra solo el conjunto cargado | P2 | Backend/descargas |
| Identidad administrativa solo por correo | No se distingue nombre, homónimos ni usuarios sin correo | P2 | Backend/identidad |
| Disponibilidad efectiva de archivos | El estado depende del resultado y puede requerir verificación | P2 | Backend/almacenamiento |
| Acciones administrativas inexistentes | No se pueden cancelar, reintentar, eliminar o compartir desde Admin | P2 | Producto/backend |
| Conflicto de actualización de accesos | Se detecta, pero no hay resolución 409 | P2 | Backend/contratos |
| Pérdida de borrador al caducar la sesión | El inicio de sesión no recupera cambios | P2 | Frontend/auth |
| Errores del explorador sin reintento | Error técnico o acceso denegado deja al usuario sin salida clara | P2 | Frontend/explorador |
| Explorador sin búsqueda, orden ni selección múltiple | Escala mal con muchas carpetas | P2 | Frontend/explorador |
| El explorador no admite XLSX | No se debe ofrecer un formato ausente | P3 | Contratos/exportaciones |
| Preferencias de descarga locales | Sin sincronización entre equipos | P3 | Producto |
| Progreso real de conversiones | El seguimiento depende de estados disponibles | P3 | Backend/descargas |
| Integridad de exportaciones | Validaciones pendientes de fases anteriores | P3 | Exportaciones |

No se modificaron permisos ni persistencia en esta fase.
