import { describe, expect, test } from "vitest";
import { NAVEGACION, navegacionParaRol } from "./navegacion";

describe("navegación local de reportes", () => {
  test("usuario ve inicio y reportes", () => {
    expect(navegacionParaRol("usuario").map((item) => item.to)).toEqual([
      "/",
      "/reportes",
      "/reportes/nuevo",
      "/descargas",
    ]);
  });
  test("admin ve catálogo, universos y usuarios", () => {
    expect(navegacionParaRol("admin").map((item) => item.to)).toEqual([
      "/",
      "/reportes",
      "/reportes/nuevo",
      "/descargas",
      "/catalogo",
      "/universos",
      "/usuarios",
      "/configuracion",
    ]);
  });
  test("no contiene rutas Qlik heredadas", () =>
    expect(JSON.stringify(NAVEGACION).toLowerCase()).not.toContain("qlik"));
});
