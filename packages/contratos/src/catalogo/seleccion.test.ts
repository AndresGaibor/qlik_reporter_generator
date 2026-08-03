import { describe, expect, test } from "bun:test";
import { esquemaSincronizarCatalogo } from "./index";

describe("selección de tablas de catálogo", () => {
  test("acepta identificadores completos y rechaza selección vacía", () => {
    expect(
      esquemaSincronizarCatalogo.parse({
        identificadores: ["proyecto.dataset.ventas"],
      }).identificadores,
    ).toEqual(["proyecto.dataset.ventas"]);
    expect(() =>
      esquemaSincronizarCatalogo.parse({ identificadores: [] }),
    ).toThrow();
  });
});
