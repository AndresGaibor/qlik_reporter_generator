# QLIK-UI-FINAL — cierre integral UI/UX de escritorio

Entrega definitiva de interfaz para Qlik Report. Incluye cambios, parche incremental, capturas reales renderizadas, mosaicos, catálogo de mensajes, resultados de verificación, informe final y pendientes técnicos separados.

## Base

- Commit base: `ba396e9c9a4ce21e0396cdb82901d83aaa20ebb7`
- Commit de código renderizado: `944606793ddde1cf78393227c51bc3433aa818d2`
- Rama: `main`

## Contenido

| Ruta | Contenido |
|---|---|
| `cambios-ui-final.patch` | Parche incremental limpio de `apps/web/src` contra el commit base |
| `cambios-ui-final.stat.txt` | Resumen de archivos y líneas |
| `capturas/` | 51 capturas PNG reales de escritorio |
| `mosaicos/` | 5 mosaicos consolidados |
| `pruebas/` | Lint, typecheck, 321 pruebas web, build y 14 casos de clasificación |
| `CATALOGO-MENSAJES.md` | Mensajes operativos consolidados |
| `INFORME-FINAL-UI-UX.md` | Informe de decisiones, correcciones y límites |
| `PENDIENTES-TECNICOS.md` | Pendientes de hardening, fuera de este cierre visual |
| `MANIFIESTO.json` / `MANIFIESTO.md` | SHA-256, dimensiones, perfil, escenario y estado de verificación |
| `COMMIT.txt` | Commits y trazabilidad del render |
| `harness-fixtures-space.ts` / `harness-vite.config.space.ts` | Fixture local usado para evidencia; no es código de producción |

## Alcance y honestidad de la evidencia

Las capturas se generaron contra la compilación de desarrollo real con un fixture HTTP local del frontend (`harness-*`). No son mockups estáticos ni capturas de producción. Los datos, identidades y estados de archivo son de fixture. No se certifican backend, autorización de servidor, persistencia real ni transferencia de archivos.

## Reproducción

```bash
# desde la raíz del repo
cp evidencias/ui-final/harness-fixtures-space.ts apps/web/fixtures-space.ts
cp evidencias/ui-final/harness-vite.config.space.ts apps/web/vite.config.space.ts
cd apps/web && bun x vite --config vite.config.space.ts
# luego abrir http://127.0.0.1:4525
```

Los archivos de fixture no forman parte del parche de producción.
