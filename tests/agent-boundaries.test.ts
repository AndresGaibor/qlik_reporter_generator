import { afterEach, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  type ModuloAuditable,
  auditarLimitesModulares,
} from "../scripts/agent/module-boundaries";

const temporales: string[] = [];
afterEach(async () => {
  await Promise.all(
    temporales.splice(0).map((ruta) => rm(ruta, { recursive: true })),
  );
});

const crearRepo = async () => {
  const root = await mkdtemp(join(tmpdir(), "limites-modulares-"));
  temporales.push(root);
  return root;
};

const escribir = async (root: string, ruta: string, contenido: string) => {
  const destino = join(root, ruta);
  await mkdir(join(destino, ".."), { recursive: true });
  await writeFile(destino, contenido);
};

const modulo = (
  id: string,
  path: string,
  dependsOn: string[] = [],
  publicEntrypoints: string[] = [`${path}/index.ts`],
  routes: string[] = [],
): ModuloAuditable => ({ id, path, dependsOn, publicEntrypoints, routes });

describe("gate de límites modulares", () => {
  test("detecta una dependencia entre módulos no declarada", async () => {
    const root = await crearRepo();
    await escribir(
      root,
      "src/a/index.ts",
      'import { b } from "../b/index";\nexport { b };\n',
    );
    await escribir(root, "src/b/index.ts", "export const b = 1;\n");

    const resultado = await auditarLimitesModulares({
      root,
      modules: [modulo("a", "src/a"), modulo("b", "src/b")],
    });

    expect(resultado.violaciones).toContainEqual(
      expect.objectContaining({
        tipo: "dependencia-no-declarada",
        moduloOrigen: "a",
        moduloDestino: "b",
        archivo: "src/a/index.ts",
      }),
    );
  });

  test("acepta la relación cuando dependsOn la declara", async () => {
    const root = await crearRepo();
    await escribir(root, "src/a/index.ts", 'export { b } from "../b/index";\n');
    await escribir(root, "src/b/index.ts", "export const b = 1;\n");

    const resultado = await auditarLimitesModulares({
      root,
      modules: [modulo("a", "src/a", ["b"]), modulo("b", "src/b")],
    });

    expect(resultado.violaciones).toEqual([]);
    expect(resultado.dependenciasObservadas).toContainEqual({
      origen: "a",
      destino: "b",
    });
  });

  test("rechaza imports internos fuera de publicEntrypoints", async () => {
    const root = await crearRepo();
    await escribir(
      root,
      "src/a/index.ts",
      'import { secreto } from "../b/interno";\nexport { secreto };\n',
    );
    await escribir(root, "src/b/index.ts", "export const publico = 1;\n");
    await escribir(root, "src/b/interno.ts", "export const secreto = 2;\n");

    const resultado = await auditarLimitesModulares({
      root,
      modules: [modulo("a", "src/a", ["b"]), modulo("b", "src/b")],
    });

    expect(resultado.violaciones).toContainEqual(
      expect.objectContaining({
        tipo: "entrada-no-publica",
        moduloOrigen: "a",
        moduloDestino: "b",
        especificador: "../b/interno",
      }),
    );
  });

  test("resuelve alias web y subpaths de contratos", async () => {
    const root = await crearRepo();
    await escribir(
      root,
      "apps/web/src/modulos/reportes/index.ts",
      'import { cliente } from "@/compartido/index";\nimport type { Reporte } from "@reportes/contratos/reportes";\nexport { cliente };\nexport type { Reporte };\n',
    );
    await escribir(
      root,
      "apps/web/src/compartido/index.ts",
      "export const cliente = {};\n",
    );
    await escribir(
      root,
      "packages/contratos/src/reportes/index.ts",
      "export interface Reporte {}\n",
    );

    const resultado = await auditarLimitesModulares({
      root,
      modules: [
        modulo("web-reportes", "apps/web/src/modulos/reportes", [
          "web-compartido",
          "contratos-reportes",
        ]),
        modulo("web-compartido", "apps/web/src/compartido"),
        modulo("contratos-reportes", "packages/contratos/src/reportes"),
      ],
      aliases: [{ prefix: "@/", path: "apps/web/src/" }],
      packages: [
        { prefix: "@reportes/contratos/", path: "packages/contratos/src/" },
      ],
    });

    expect(resultado.violaciones).toEqual([]);
    expect(resultado.dependenciasObservadas).toEqual([
      { origen: "web-reportes", destino: "contratos-reportes" },
      { origen: "web-reportes", destino: "web-compartido" },
    ]);
  });

  test("ignora imports usados solo por pruebas", async () => {
    const root = await crearRepo();
    await escribir(root, "src/a/index.ts", "export const a = 1;\n");
    await escribir(
      root,
      "src/a/integracion.test.ts",
      'import { b } from "../b/interno";\nvoid b;\n',
    );
    await escribir(root, "src/b/index.ts", "export const b = 1;\n");
    await escribir(root, "src/b/interno.ts", "export const b = 2;\n");

    const resultado = await auditarLimitesModulares({
      root,
      modules: [modulo("a", "src/a"), modulo("b", "src/b")],
    });

    expect(resultado.violaciones).toEqual([]);
    expect(resultado.dependenciasObservadas).toEqual([]);
  });

  test("detecta prefijos Hono montados y no documentados", async () => {
    const root = await crearRepo();
    await escribir(
      root,
      "src/app.ts",
      'import { crearRutasUsuarios } from "./usuarios/rutas";\napp.route("/api/usuarios", crearRutasUsuarios());\n',
    );
    await escribir(
      root,
      "src/usuarios/rutas.ts",
      'export const crearRutasUsuarios = () => app.get("/", () => null);\n',
    );

    const resultado = await auditarLimitesModulares({
      root,
      modules: [modulo("api-usuarios", "src/usuarios", [], ["rutas.ts"], [])],
      routeAudits: [
        {
          kind: "hono",
          compositionFiles: ["src/app.ts"],
        },
      ],
    });

    expect(resultado.violaciones).toContainEqual(
      expect.objectContaining({
        tipo: "ruta-no-documentada",
        moduloOrigen: "api-usuarios",
        ruta: "/api/usuarios",
        archivo: "src/app.ts",
      }),
    );
  });

  test("detecta rutas TanStack ausentes del mapa", async () => {
    const root = await crearRepo();
    await escribir(
      root,
      "apps/web/src/app/router.tsx",
      'const usuarios = createRoute({ path: "/usuarios", component: PaginaUsuarios });\n',
    );

    const resultado = await auditarLimitesModulares({
      root,
      modules: [
        modulo(
          "web-app",
          "apps/web/src/app",
          [],
          ["apps/web/src/app/router.tsx"],
          ["/"],
        ),
      ],
      routeAudits: [
        {
          kind: "tanstack",
          moduleId: "web-app",
          files: ["apps/web/src/app/router.tsx"],
        },
      ],
    });

    expect(resultado.violaciones).toContainEqual(
      expect.objectContaining({
        tipo: "ruta-no-documentada",
        moduloOrigen: "web-app",
        ruta: "/usuarios",
        archivo: "apps/web/src/app/router.tsx",
      }),
    );
  });
});
