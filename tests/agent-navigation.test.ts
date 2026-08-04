import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = process.cwd();
const leerJson = (ruta: string) =>
  JSON.parse(readFileSync(resolve(ROOT, ruta), "utf8"));

const ejecutar = (argumentos: string[]) =>
  Bun.spawnSync({
    cmd: ["bun", "run", ...argumentos],
    cwd: ROOT,
    stdout: "pipe",
    stderr: "pipe",
    env: process.env,
  });

describe("navegación para agentes", () => {
  test("expone las entradas jerárquicas principales", () => {
    for (const ruta of [
      "AGENTS.md",
      "PROJECT_MAP.md",
      "project-map.json",
      "apps/api/AGENTS.md",
      "apps/web/AGENTS.md",
      "packages/contratos/AGENTS.md",
    ]) {
      expect(existsSync(resolve(ROOT, ruta)), `debe existir ${ruta}`).toBe(
        true,
      );
    }
  });

  test("declara comandos estables en package.json", () => {
    const paquete = leerJson("package.json");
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
      expect(paquete.scripts).toHaveProperty(script);
    }
  });

  test("el mapa registra módulos y tarjetas existentes", () => {
    const mapa = leerJson("project-map.json") as {
      modules: Array<{
        id: string;
        path: string;
        instructions: string;
        docs: string[];
      }>;
    };
    const ids = mapa.modules.map((modulo) => modulo.id);
    expect(ids).toContain("api-reportes");
    expect(ids).toContain("api-ejecuciones");
    expect(ids).toContain("web-reportes");
    expect(ids).toContain("contratos-reportes");

    for (const modulo of mapa.modules) {
      expect(existsSync(resolve(ROOT, modulo.path))).toBe(true);
      expect(existsSync(resolve(ROOT, modulo.instructions))).toBe(true);
      for (const documento of modulo.docs) {
        expect(existsSync(resolve(ROOT, documento))).toBe(true);
      }
    }
  });

  test("el mapa no expone rutas sensibles o artefactos pesados", () => {
    const mapa = readFileSync(resolve(ROOT, "project-map.json"), "utf8");
    for (const prohibido of [
      '".env"',
      "local.db",
      "node_modules",
      "descargas/",
      ".worktrees/",
    ]) {
      expect(mapa).not.toContain(prohibido);
    }
  });

  test("el gate de límites contrasta código y catálogo", () => {
    const resultado = ejecutar(["agent:boundaries"]);
    expect(resultado.exitCode, resultado.stderr.toString()).toBe(0);
  });

  test("los artefactos generados están sincronizados", () => {
    const resultado = ejecutar(["agent:check"]);
    expect(resultado.exitCode, resultado.stderr.toString()).toBe(0);
  });

  test("la CLI explica relaciones de un módulo", () => {
    const resultado = ejecutar(["project:show", "api-reportes"]);
    const salida = resultado.stdout.toString();
    expect(resultado.exitCode, resultado.stderr.toString()).toBe(0);
    expect(salida).toContain("Módulo: api-reportes");
    expect(salida).toContain("api-catalogo");
    expect(salida).toContain("api-ejecuciones");
  });
});
