import { describe, expect, it } from "bun:test";
import { readdir } from "node:fs/promises";
import { join } from "node:path";

async function archivos(ruta: string): Promise<string[]> {
  const entradas = await readdir(ruta, { withFileTypes: true });
  const resultado: string[] = [];
  for (const entrada of entradas) {
    const path = join(ruta, entrada.name);
    if (entrada.isDirectory()) resultado.push(...(await archivos(path)));
    else if (
      /\.(ts|tsx)$/.test(entrada.name) &&
      !entrada.name.includes(".test.")
    )
      resultado.push(path);
  }
  return resultado;
}

const PATRON_RESIDUOS_LEGACY =
  /(?:\b(?:crear|actualizar|clonar)Reporte\s*\(|from\(reportes\)|innerJoin\(reportes\)|\/reportes\/nueva|automatizacionVinculada|auto\.nombre[\s\S]{0,160}flujo\.nombre|flujo\.nombre[\s\S]{0,160}auto\.nombre)/;

describe("guardas de retiro de semántica legacy de Automate por reporte", () => {
  it("sigue detectando el catálogo local sin confundir el ID de ruta del Dataflow", () => {
    expect(PATRON_RESIDUOS_LEGACY.test("db.select().from(reportes)")).toBe(
      true,
    );
    expect(PATRON_RESIDUOS_LEGACY.test("crearReporte(datos)")).toBe(true);
    expect(PATRON_RESIDUOS_LEGACY.test("const reporteId = id;")).toBe(false);
  });

  it("impide reintroducir el catálogo local y la identidad legacy de reportes", async () => {
    const raices = [
      join(import.meta.dir, "modulos"),
      join(import.meta.dir, "../../web/src"),
      join(import.meta.dir, "../../../packages/contratos/src"),
    ];
    const violaciones: string[] = [];
    // `reporteId` es el parámetro de ruta del Dataflow de Qlik; el catálogo
    // legacy que esta guardia protege se detecta por sus APIs y tabla.
    const residuosLegacy = PATRON_RESIDUOS_LEGACY;

    for (const raiz of raices) {
      for (const archivo of await archivos(raiz)) {
        const contenido = await Bun.file(archivo).text();
        if (residuosLegacy.test(contenido)) violaciones.push(archivo);
      }
    }

    const navegacion = await Bun.file(
      join(import.meta.dir, "../../web/src/app/navegacion.ts"),
    ).text();
    if (/\{[^}]*to:\s*["']\/flujos["']/.test(navegacion)) {
      violaciones.push("apps/web/src/app/navegacion.ts");
    }

    expect(violaciones).toEqual([]);
  });

  it("deja fuera del código productivo la creación legacy y el stop de Qlik", async () => {
    const raices = [
      join(import.meta.dir, "modulos"),
      join(import.meta.dir, "../../web/src/modulos/reportes"),
      join(import.meta.dir, "../../../packages/contratos/src"),
    ];
    const violaciones: string[] = [];
    for (const raiz of raices) {
      for (const archivo of await archivos(raiz)) {
        const contenido = await Bun.file(archivo).text();
        if (
          /CrearAutomatizacionDesdePlantilla|detenerEjecucion|clonarAutomatizacion/.test(
            contenido,
          )
        ) {
          violaciones.push(archivo);
        }
      }
    }
    expect(violaciones).toEqual([]);
  });

  it("no deja rutas frontend apuntando a superficies HTTP retiradas", async () => {
    const raiz = join(import.meta.dir, "../../web/src");
    const violaciones: string[] = [];
    const rutasRetiradas =
      /\/(?:destinos|tablas)(?:\/|["'`])|\/reportes\/configuracion-tenant/;
    for (const archivo of await archivos(raiz)) {
      const contenido = await Bun.file(archivo).text();
      if (rutasRetiradas.test(contenido)) violaciones.push(archivo);
    }
    expect(violaciones).toEqual([]);
  });
});
