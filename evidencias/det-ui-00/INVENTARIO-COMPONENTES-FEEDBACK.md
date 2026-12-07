# Inventario de componentes de feedback

Nombres reales del repositorio. No se modificaron en esta fase salvo los ajustes técnicos indicados al final.

| Componente | Archivo | Variantes | Uso actual (módulos) | Observaciones |
| --- | --- | --- | --- | --- |
| `EstadoError` | `apps/web/src/compartido/componentes/feedback/estado-error.tsx` | `general`, `conexion`, `servidor`, `no-encontrado`; título/descripción por pantalla; referencia + copiar | Reportes (lista y detalle), ejecución, descargas, administración, diagnóstico, setup | Tarjeta genérica; en el detalle todas las causas de error se ven iguales. No muestra `mensaje` técnico. |
| `EstadoRuta` | `.../feedback/estado-ruta.tsx` | Por tipo de error de ruta | Errores de navegación | Duplica estructura de `EstadoError`. |
| `EstadoCarga` | `.../ui/estado-carga.tsx` | Mensaje simple | 15 archivos (admin, descargas, reportes, diagnóstico) | Sin skeleton; el detalle usa texto plano «Cargando reporte…». |
| `Skeleton` | `.../ui/skeleton.tsx` | Bloque animado | 5 archivos | No se usa en el detalle. |
| `EmptyState` | `.../ui/empty-state.tsx` | Título/descripción/icono/acción | 3 archivos | El detalle no lo usa: estados vacíos inline. |
| `NotificacionesProvider` / `useNotificaciones` | `.../feedback/notificaciones.tsx` | `exito`, `error`; cierre 5 s | Detalle, lista, admin, descargas, diagnóstico | Toasts; sin acción de deshacer. |
| `Tooltip` | `.../ui/tooltip.tsx` | Posición por defecto | 16 archivos; botones del detalle | Contenido de ayuda; no interactivo. |
| `StatusBadge` | `.../ui/status-badge.tsx` | `exito`, `error`, `progreso`, `neutral` | Historial de ejecuciones, ejecución, descargas | Basado en `Badge`. |
| `Badge` | `.../ui/badge.tsx` | `neutral`, `success`, `warning`, `danger`, `info` | Varias pantallas; ejecuciones, accesos | El detalle usa badges propios en resumen/historial (duplicación). |
| `ConfirmDialog` | `.../ui/confirm-dialog.tsx` | `default`, `danger` | Cancelar ejecución, confirmaciones administrativas | Usado por `DialogoCancelarEjecucion`. |
| `ModalGestionarAcceso` | `.../ui/modal-gestionar-acceso.tsx` | Recurso reporte/descarga; modo usuario final | Detalle y lista de reportes, descargas | Textos y permisos centralizados. |
| `EstadoPreflight` | `apps/web/src/modulos/reportes/componentes/estado-preflight.tsx` | Validando, error, sin datos, incompatible, válido, detalle técnico | Resumen, Evidencia técnica, modal de ejecución | Duplica cajas rojas/ámbar que no usan `Badge`/`EstadoError`. |
| `PanelEstadoEjecucion` | `.../componentes/panel-estado-ejecucion.tsx` | En curso, preparando, cancelando; avisos de lentitud/demanda/volumen | Detalle | Progreso indeterminado; `aria-live`. |
| `DialogoCancelarEjecucion` | `.../componentes/dialogo-cancelar-ejecucion.tsx` | Cancelando | Detalle | Envuelve `ConfirmDialog`. |
| `ResumenAuditableReporte` | `.../componentes/detalle/resumen-auditable-reporte.tsx` | Cargando, error, vacío de filtros, plegables | Detalle | Caja de error propia (no `EstadoError`) y botones plegables. |
| `EstimacionEjecucionReporte` | `.../componentes/detalle/estimacion-ejecucion-reporte.tsx` | Cargando, error, válida, inválida | Detalle | Usa `EstadoPreflight`. |
| `HistorialAuditoriaReporte` | `.../componentes/detalle/historial-auditoria-reporte.tsx` | Vacío, estados, error externo, acordeón técnico | Detalle | Vacío inline; mensajes de error por ejecución. |
| `VistaPreviaReporte` | `.../componentes/detalle/vista-previa-reporte.tsx` | Cargando (`role=status`), error, datos, aproximación | Detalle | Tabla con scroll horizontal interno. |
| `ModalConfirmarEjecucion` | `.../componentes/modal-confirmar-ejecucion.tsx` | Confirmación, riesgo, iniciando, estimaciones no disponibles | Detalle y lista | `dialog` nativo con trampa de foco. |

## Duplicaciones detectadas (sin modificar)

- Cajas de error rojas/ámbar repetidas en `ResumenAuditableReporte`, `EstadoPreflight`, `VistaPreviaReporte`, `PanelEstadoEjecucion` y el detalle; no usan un componente común.
- Badges propios en resumen/historial conviviendo con `Badge` y `StatusBadge`.
- Textos vacíos inline en historial y resumen frente a `EmptyState`.
- Carga: `EstadoCarga`, `Skeleton` y textos planos conviven; el detalle usa texto plano.
- Toasts de error muestran `error.message` del cliente; en 5xx el cliente ya entrega un mensaje genérico seguro.

## Ajustes técnicos de esta fase

| Cambio | Archivo |
| --- | --- |
| Copia de referencia con `aria-live`, reinicio al cambiar la referencia y error de portapapeles | `estado-error.tsx` |
| Tooltip de nombres truncados con `pointer-events-auto`, descarte con Escape y reinicio al salir del hover | `lista-reportes.tsx` |
| Política explícita de mensajes 5xx y detalles por código | `apps/api/src/nucleo/http/respuestas.ts` |
| Prohibición de reenviar mensajes crudos de Qlik | `error-api-qlik.ts` |
