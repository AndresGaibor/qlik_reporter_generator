import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { generarArtefactos } from "./agent/render";

const root = resolve(import.meta.dir, "..");
const artefactos = [...generarArtefactos().entries()].sort(([a], [b]) =>
  a.localeCompare(b),
);

for (const [ruta, contenido] of artefactos) {
  const destino = resolve(root, ruta);
  await mkdir(dirname(destino), { recursive: true });
  await writeFile(destino, contenido, "utf8");
}

console.log(`Mapas de agentes generados: ${artefactos.length} archivos.`);
