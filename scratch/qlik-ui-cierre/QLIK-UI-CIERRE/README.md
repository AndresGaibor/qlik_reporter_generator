# Qlik Report — cierre integral UI/UX de escritorio

**Una sola integración final, sin nuevas fases de auditoría.** Base de trabajo: ADM-UI-01, commit `ba396e9c9a4ce21e0396cdb82901d83aaa20ebb7`. No es un checkout del repositorio completo. El Explorador y la entrada de Configuración se recuperaron de DES-UI-03; los cambios posteriores entregados no los incluyen en sus diffs de aplicación. La página administrativa se reconstruyó por hunks de ADM-UI-01, no como archivo completo. Verificar contra el HEAD real antes de aplicar.

## Qué hay en este paquete

| Archivo | Estado |
|---|---|
| `01-explorador.patch` | Código real: Explorador de escritorio, búsqueda local, orden de archivos, tabla, navegación, acciones secundarias, iconos funcionales, mensajes y estados. Mantiene el componente compacto anterior bajo 1024 px. |
| `02a-estados-admin.patch` | Código real: distingue sin archivos/sin registros, comprueba señales de disponibilidad y evita afirmar disponibilidad desconocida. |
| `02b-tabla-admin.patch` | Código real: filtro coherente con estado visible, búsqueda fiel al contrato, total visible, filtros estables y textos breves. |
| `02c-cancelacion.patch` | Código real: distingue cancelación pendiente del procesamiento habitual. |
| `03-configuracion-entrada.patch` | Código real: mensajes claros de la entrada de Configuración. No reemplaza los formularios administrativos internos. |
| `integracion/.../inicio-operativo.tsx` | Vista React implementada para Inicio. Requiere conectar datos, permisos y rutas de la página real. No sustituir a ciegas las acciones existentes. |
| `referencia-codigo/` | Archivos completos disponibles después de cambios, para consultar si hay conflictos. No copiarlos encima del HEAD ni aplicarlos además de los parches. |
| `CIERRE-FINAL-PARA-AGENTE.md` | Contrato de integración, decisiones concretas de las pantallas restantes, criterios finales y evidencias. |
| `pruebas/` | Verificación local de la clasificación y resultados de comprobaciones. |

## Aplicar

Extraer fuera del repositorio. Crear una rama desde el HEAD de la VM, con cambios locales guardados. Desde la raíz del repo:

```bash
bash /ruta/QLIK-UI-CIERRE/aplicar.sh
```

El script comprueba todos los parches antes de aplicar el conjunto. Si hay conflicto, no fuerza el cambio ni sobrescribe archivos. El agente debe portar la intención del hunk al HEAD. No aplicar los archivos de `referencia-codigo` por segunda vez.

A continuación ejecutar el documento `CIERRE-FINAL-PARA-AGENTE.md` completo en esa misma integración. Conectar `onReintentar` al refetch real de cada ámbito del Explorador. Integrar Inicio con los datos de la página existente y terminar Configuración e inicio de sesión sin alterar sus contratos. Formatear con Biome del proyecto y ejecutar su typecheck, pruebas y build.

## Alcance y límites

- Escritorio exclusivamente (1366×768, 1440×900, 1920×1080). No rediseñar móvil ni pedir nuevas evidencias móviles. Se conserva el Explorador compacto anterior; comprobar solo que no haya regresión accidental.
- No nuevas dependencias, migraciones, cambios de autorización o infraestructura. No introducir funcionalidades de backend ficticias.
- No se dispone del árbol completo actual, sus dependencias ni acceso a la VM del agente. La vista interna de Configuración, el código de Inicio, el llamador del Explorador y el login completo no fueron entregados. Por eso se distingue el parche aplicable de las integraciones restantes.
- Se verificaron los cinco parches contra archivos disponibles o fragmentos reconstruidos, 14 casos de clasificación y la sintaxis de 5 archivos TS/TSX con TypeScript. No se ejecutaron las suites del workspace ni la aplicación real. No se incluyen capturas ficticias de una aplicación modificada. La certificación visual final corresponde a la ejecución en la VM del agente.
