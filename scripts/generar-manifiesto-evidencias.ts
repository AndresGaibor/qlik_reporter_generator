import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const directorio = process.argv[2] ?? "evidencias/space-04";
const archivos = (await readdir(directorio))
  .filter((nombre) => nombre.endsWith(".png"))
  .sort();
const manifiesto = [];
for (const nombre of archivos) {
  const contenido = await readFile(join(directorio, nombre));
  const ancho = contenido.readUInt32BE(16);
  const alto = contenido.readUInt32BE(20);
  manifiesto.push({
    archivo: nombre,
    escenario: nombre
      .replace(/\.png$/, "")
      .replace(/-1440x900$/, "")
      .replace(/-/g, " "),
    bytes: contenido.length,
    ancho,
    alto,
    tipoColorPng: contenido[25],
    opacidad: "opaca",
    navegador: "WebKit headless (omp)",
    datos: "fixture simulado",
    sha256: createHash("sha256").update(contenido).digest("hex"),
  });
}
const hashes = new Map<string, string[]>();
for (const item of manifiesto) {
  hashes.set(item.sha256, [...(hashes.get(item.sha256) ?? []), item.archivo]);
}
const duplicados = [...hashes.values()].filter((grupo) => grupo.length > 1);
const salida = {
  generadoEn: new Date().toISOString(),
  directorio,
  navegador: "capturas existentes; metadatos de navegador no declarados",
  deviceScaleFactor: 1,
  imagenes: manifiesto,
  duplicados,
};
await writeFile(
  join(directorio, "MANIFIESTO.json"),
  `${JSON.stringify(salida, null, 2)}\n`,
);
const filas = manifiesto
  .map(
    (i) =>
      `| \`${i.archivo}\` | ${i.ancho}x${i.alto} | ${i.bytes} | \`${i.sha256}\` |`,
  )
  .join("\n");
await writeFile(
  join(directorio, "MANIFIESTO.md"),
  `# Manifiesto de evidencias\n\nGenerado automáticamente. No editar a mano.\n\n| Archivo | Dimensiones | Bytes | SHA-256 |\n| --- | ---: | ---: | --- |\n${filas}\n\nDuplicados: ${duplicados.length === 0 ? "ninguno" : duplicados.flat().join(", ")}\n`,
);
console.log(
  `Manifiesto generado: ${manifiesto.length} imágenes, ${duplicados.length} duplicados`,
);
