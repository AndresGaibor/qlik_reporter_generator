# Pendientes técnicos · ACC-UI-02

| Pendiente | Impacto | Prioridad | Responsable |
| --- | --- | --- | --- |
| `GET/PUT /api/reportes/:flujoId/compartido` no valida propietario ni administrador | Un usuario autenticado podría leer o sobrescribir accesos | P1 | Backend/autorización |
| Ocultar métricas sin acceso no resuelve la autorización | Los datos siguen disponibles si se consulta la API directamente | P1 | Backend/permisos |
| Autorización real de «Actualizar información» | La UI solo recarga; verificar que las fuentes consultadas respetan permisos | P2 | Backend/reportes |
| Correo del propietario ausente en el contrato de reporte | Si falla el directorio, el propietario no muestra correo | P2 | Contratos/reportes |
| Propietario sin `propietarioIdQlik` | La exclusión por ID no puede aplicarse; podría reaparecer en búsqueda | P2 | Contratos/reportes |
| Conflicto de actualización | Se detecta el cambio externo, pero no hay resolución 409 ni fusión | P2 | Backend/contratos |
| Pérdida del borrador al caducar la sesión | El borrador vive en memoria; el inicio de sesión no lo recupera | P2 | Frontend/auth |
| Preferencias de descarga locales | No se sincronizan entre equipos | P3 | Producto |
| Exportaciones: formatos CSV/Excel, fechas y decimales | Pendiente heredado de fases anteriores | P3 | Exportaciones |
| Administración de descargas sin filtros, tabla ni acciones por estado | Escala mal con muchas ejecuciones | P2 | Frontend/admin |
| «Ver archivos» visible en ejecuciones sin archivos | Acción potencialmente inválida o engañosa | P2 | Frontend/admin |
| Permisos Qlik y aplicación pueden diferir | La UI no debe prometer acciones no autorizadas | P2 | Backend/Qlik |
| Conflicto no simulado en evidencias | El fixture no reproduce una respuesta 409 fiel | P3 | QA |

No se modificaron reglas de autorización en esta fase.
