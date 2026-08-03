import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const raiz = process.cwd();
const proveedorHeredado = ["q", "lik"].join("");
const terminos = [proveedorHeredado, "tenant", "automatizaci", "dataflow"];

function archivosProducto(directorio: string): string[] {
  return readdirSync(directorio).flatMap((nombre) => {
    const ruta = join(directorio, nombre);
    if (statSync(ruta).isDirectory()) return archivosProducto(ruta);
    if (/\.(test|spec)\.[cm]?[jt]sx?$/.test(nombre)) return [];
    return [ruta];
  });
}

describe("producto BigQuery sin proveedor heredado", () => {
  test("código, infraestructura y documentación no conservan el producto retirado", () => {
    const rutas = [
      "apps/api/src",
      "apps/web/src",
      "packages/contratos/src",
      "docs/arquitectura",
      "docs/desarrollo",
      "docs/operacion",
      "deploy",
    ]
      .flatMap((ruta) => archivosProducto(resolve(raiz, ruta)))
      .concat(
        resolve(raiz, "README.md"),
        resolve(raiz, "docs/INDEX.md"),
        resolve(raiz, ".env.example"),
        resolve(raiz, "compose.yaml"),
        resolve(raiz, "Dockerfile"),
      );
    const coincidencias = rutas.flatMap((ruta) => {
      const texto =
        `${relative(raiz, ruta)}\n${readFileSync(ruta, "utf8")}`.toLowerCase();
      return terminos
        .filter((termino) => texto.includes(termino))
        .map((termino) => `${relative(raiz, ruta)}:${termino}`);
    });
    expect(coincidencias).toEqual([]);
  });

  test("los contratos y tipos antiguos ya no existen", () => {
    for (const ruta of [
      "packages/contratos/src/admin",
      "packages/contratos/src/autenticacion",
      "packages/contratos/src/automatizaciones",
      "packages/contratos/src/destinos",
      "packages/contratos/src/flujos",
      `packages/contratos/src/${proveedorHeredado}`,
      "apps/api/src/nucleo/sesion/tipos-sesion.ts",
    ])
      expect(existsSync(resolve(raiz, ruta)), ruta).toBe(false);
  });
});
