import { expect, test } from "bun:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nombre) => {
    const ruta = join(dir, nombre);
    return statSync(ruta).isDirectory() ? archivos(ruta) : [ruta];
  });
}
test("el backend no contiene módulos ni imports Qlik", () => {
  const raiz = join(import.meta.dir, "modulos");
  const fuentes = archivos(raiz).filter(
    (ruta) => ruta.endsWith(".ts") && !ruta.endsWith(".test.ts"),
  );
  expect(fuentes.some((ruta) => ruta.toLowerCase().includes("qlik"))).toBe(
    false,
  );
  expect(
    fuentes
      .map((ruta) => readFileSync(ruta, "utf8"))
      .join("\n")
      .toLowerCase(),
  ).not.toContain("qlik");
});
