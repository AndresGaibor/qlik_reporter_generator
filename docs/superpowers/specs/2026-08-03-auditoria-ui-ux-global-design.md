# Diseño de auditoría UI/UX global

## Objetivo

Unificar toda la plataforma de reportes con la claridad visual y el lenguaje humano ya aplicados en `/setup`, sin alterar contratos de backend ni lógica de negocio.

## Principios

- Cada pantalla debe responder qué puede hacer el usuario, qué necesita y qué ocurre después.
- Estados de carga, vacío, error y éxito deben usar patrones compartidos.
- Los términos técnicos se explican en contexto; no se eliminan cuando son necesarios.
- Las acciones primarias deben ser visibles y las destructivas deben confirmar intención.
- La navegación debe funcionar con teclado, móvil y lectores de pantalla.
- No se mostrarán secretos, IDs internos innecesarios ni mensajes crudos del servidor.

## Arquitectura visual

### Sistema compartido

Crear componentes reutilizables para estado vacío, badge de estado, métricas y secciones de formulario. Mejorar Card, PageHeader, notificaciones y controles para que todas las páginas hereden espaciado, foco y semántica consistentes.

### Shell y autenticación

El encabezado debe priorizar marca, navegación y sesión sin saturación. En móvil, el menú se cerrará al navegar y bloqueará correctamente el fondo. Login, recuperación y restablecimiento usarán una presentación guiada con placeholders, ayudas y estados explícitos.

### Flujos operativos

Inicio mostrará accesos y estado del sistema. Reportes, detalle y descargas tendrán vacíos accionables, estados de ejecución diferenciados, información de costo legible y acciones claras. Crear reporte se dividirá en secciones progresivas y validación visible.

### Administración

Catálogo, universos, usuarios y configuración explicarán dependencias entre pasos, usarán acciones contextualizadas y mostrarán estados vacíos útiles. Las tablas serán responsivas y las listas conservarán legibilidad en móvil.

## Verificación

- Pruebas unitarias de componentes compartidos y flujos críticos.
- Auditoría Playwright con APIs interceptadas para todas las rutas.
- Viewports 1445×900, 1024×768 y 390×844.
- Cero overflow horizontal, controles sin nombre, foco perdido o secretos visibles.
- Suite completa, typecheck, build, Biome y diff check.
