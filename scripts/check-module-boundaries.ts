import { resolve } from "node:path";
import { catalogoProyecto } from "./agent/catalog";
import { auditarLimitesModulares } from "./agent/module-boundaries";

const root = resolve(import.meta.dir, "..");
const resultado = await auditarLimitesModulares({
  root,
  modules: catalogoProyecto.modules,
  aliases: [{ prefix: "@/", path: "apps/web/src/" }],
  packages: [
    {
      prefix: "@reportes/contratos/",
      path: "packages/contratos/src/",
    },
  ],
  routeAudits: [
    {
      kind: "hono",
      compositionFiles: ["apps/api/src/app.ts"],
    },
    {
      kind: "tanstack",
      moduleId: "web-app",
      files: ["apps/web/src/app/router.tsx"],
    },
  ],
});

if (resultado.violaciones.length === 0) {
  console.log(
    `Límites modulares válidos: ${resultado.dependenciasObservadas.length} relaciones observadas.`,
  );
  process.exit(0);
}

console.error("Límites modulares inválidos:\n");
for (const violacion of resultado.violaciones) {
  console.error(
    `- ${violacion.archivo}:${violacion.linea} [${violacion.tipo}] ${violacion.mensaje}`,
  );
  if (violacion.tipo === "dependencia-no-declarada") {
    console.error(
      `  Acción: añade "${violacion.moduloDestino}" a dependsOn de "${violacion.moduloOrigen}" en scripts/agent/catalog.ts.`,
    );
  } else if (violacion.tipo === "entrada-no-publica") {
    console.error(
      "  Acción: importa una entrada pública o declara explícitamente el entrypoint consumido.",
    );
  } else {
    console.error(
      `  Acción: añade "${violacion.ruta}" a routes de "${violacion.moduloOrigen}".`,
    );
  }
}
console.error("\nDespués ejecuta: bun run agent:map && bun run agent:check");
process.exit(1);
