# Resumen de verificación

| Comprobación | Comando | Resultado |
|---|---|---|
| Formato y lint | `bun run lint` | 769 archivos; sin errores |
| Typecheck | `bun run typecheck` | contratos, API y web; sin errores |
| Pruebas frontend | `bun run test:web` | 66 archivos / 321 pruebas aprobadas |
| Build | `bun run build` | contratos, API y web; completado |
| Clasificación administrativa | `node pruebas/verificar-estados.cjs .` | 14 casos aprobados |
| Parche incremental | `git apply --check` sobre `ba396e9` | aplica limpio |

La advertencia de Vite sobre un chunk JS mayor a 500 kB es informativa y no bloqueó el build.

## Scroll horizontal

Las 33 capturas base de módulos a 1366×768, 1440×900 y 1920×1080 se midieron con `document.documentElement.scrollWidth` y no presentaron desbordamiento. Las capturas de diálogos y estados usan los mismos componentes y no se midieron por separado.

## Límites

Ver `../PENDIENTES-TECNICOS.md`. La evidencia usa fixture local, no backend real.
