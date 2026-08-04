import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { catalogoProyecto } from "./agent/catalog";
import { generarArtefactos } from "./agent/render";

const root = resolve(import.meta.dir, "..");
const errores: string[] = [];
const rutaAbsoluta = (ruta: string) => resolve(root, ruta);

for (const [ruta, esperado] of generarArtefactos()) {
  const destino = rutaAbsoluta(ruta);
  if (!existsSync(destino)) {
    errores.push(`Falta archivo generado: ${ruta}`);
    continue;
  }
  const actual = readFileSync(destino, "utf8");
  if (actual !== esperado) errores.push(`Archivo desactualizado: ${ruta}`);
}

for (const app of catalogoProyecto.applications) {
  if (!existsSync(rutaAbsoluta(app.path)))
    errores.push(`Falta aplicación: ${app.path}`);
  for (const entrada of app.entrypoints) {
    if (!existsSync(rutaAbsoluta(entrada)))
      errores.push(`Falta entrada: ${entrada}`);
  }
}

for (const modulo of catalogoProyecto.modules) {
  if (!existsSync(rutaAbsoluta(modulo.path)))
    errores.push(`Falta módulo: ${modulo.path}`);
  for (const entrada of modulo.publicEntrypoints) {
    const ruta =
      entrada.startsWith("apps/") || entrada.startsWith("packages/")
        ? entrada
        : `${modulo.path}/${entrada}`;
    if (!existsSync(rutaAbsoluta(ruta)))
      errores.push(`Falta entrada pública: ${ruta}`);
  }
}

const paquete = JSON.parse(
  readFileSync(rutaAbsoluta("package.json"), "utf8"),
) as {
  scripts?: Record<string, string>;
};
for (const script of [
  "doctor",
  "check:quick",
  "check:affected",
  "check",
  "agent:map",
  "agent:boundaries",
  "agent:check",
  "project:list",
  "project:show",
  "project:dependencies",
  "project:dependents",
]) {
  if (!paquete.scripts?.[script])
    errores.push(`Falta script package.json: ${script}`);
}

const mapaEsperado = generarArtefactos().get("project-map.json") ?? "";
for (const sensible of [
  '".env"',
  "local.db",
  "node_modules",
  "descargas/",
  ".worktrees/",
]) {
  if (mapaEsperado.includes(sensible))
    errores.push(`El mapa expone ruta sensible: ${sensible}`);
}

if (errores.length > 0) {
  console.error("Documentación para agentes inválida:\n");
  for (const error of errores) console.error(`- ${error}`);
  console.error("\nEjecuta: bun run agent:map");
  process.exit(1);
}

console.log(
  `Documentación para agentes válida: ${catalogoProyecto.modules.length} módulos.`,
);
