# Matriz de permisos · Detalle de reporte

Perfiles reales del sistema (roles de sesión y `modoUsuarioFinal`) o fixtures equivalentes. «Sí» significa que la UI lo muestra con los datos probados; no sustituye la autorización del backend.

| Perfil | Resumen | Auditoría | Evidencia técnica | Gestionar acceso | Ver descargas | Ejecutar | Ver en Qlik Cloud | Descargas de administración | Navegación Configuración |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Usuario final propietario (`rol=usuario`, `esPropietario=true`) | Sí | Sí | Sí | Sí | Sí | Sí | Sí (si hay host) | No (`/descargas`) | No |
| Usuario final con acceso compartido (`esPropietario=false`, `compartidoConmigo=true`) | Sí | Sí | Sí | **No** | Sí | Sí | Sí | No | No |
| Usuario final con permisos limitados / sin acceso (403 del API) | No | No | No | No | No | No | No | No | No |
| Administrador en modo administrativo (`esSuperadmin=true`, modo final off) | Sí | Sí | Sí | **Sí aunque no sea propietario** | Sí | Sí | Sí | **Sí (`/descargas/administracion`)** | **Sí** |
| Administrador en modo usuario final (`esSuperadmin=true`, modo final on) | Sí | Sí | Sí | No si no es propietario | Sí | Sí | Sí | No | No |

## Evidencia técnica

- Contenido: `Detalles del Dataflow` (ID, espacio, última actualización, tipo), validación técnica de preflight (métricas, SHA-256, SQL generado con botón de copia) y, en cada ejecución, el acordeón «Ver auditoría técnica» con huella, scripts Dataflow/Talend, SQL compilado, métricas de BigQuery, job, proyecto, location y run de Qlik.
- Control de acceso en UI: **ninguno**. La pestaña y su contenido se renderizan para cualquier sesión autenticada que pueda cargar el reporte. Solo depende de que `GET /reportes/:id` y `GET /reportes/:id/preflight` autoricen al usuario.
- El backend entrega el SQL y los scripts en el contrato de preflight/ejecuciones; no se verificó una restricción adicional por rol en el frontend.
- Capturas: `tecnico-*.png`, `tecnico-movil-390x844.png`, `tecnico-sql-abierto-1440x900.png`, `perfil-*.png`.

## Hallazgos de permisos

1. La Evidencia técnica es visible para usuarios finales y compartidos, no solo para administradores o soporte. La propia pantalla advierte que «no es necesaria para consultar o ejecutar el reporte».
2. «Ver descargas» y «Ejecutar reporte» no tienen gating de rol en la UI; la autorización efectiva queda en el API.
3. El acceso administrativo a descargas cambia el endpoint (`/descargas/administracion`) y la navegación, no la pestaña de auditoría.
4. El botón Gestionar acceso respeta propietario o admin administrativo; en modo usuario final el admin pierde ese privilegio (verificado).
