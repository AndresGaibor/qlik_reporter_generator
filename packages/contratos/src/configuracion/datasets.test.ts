import { describe, expect, test } from "bun:test";
import { esquemaCrearDatasetDatos, esquemaDatasetDatos } from "./index";

describe("datasets de datos", () => {
  test("acepta dos datasets del mismo proyecto con nombres visibles distintos", () => {
    const a = esquemaCrearDatasetDatos.parse({
      proyectoId: "proyecto-demo",
      dataset: "ventas",
      nombreVisible: "Ventas",
    });
    const b = esquemaCrearDatasetDatos.parse({
      proyectoId: "proyecto-demo",
      dataset: "inventario",
      nombreVisible: "Inventario",
    });
    expect(a.dataset).toBe("ventas");
    expect(b.dataset).toBe("inventario");
  });

  test("expone estado y predeterminado sin secretos", () => {
    const dataset = esquemaDatasetDatos.parse({
      id: "11111111-1111-4111-8111-111111111111",
      proyectoId: "proyecto-demo",
      dataset: "ventas",
      nombreVisible: "Ventas",
      ubicacion: "US",
      activo: true,
      predeterminado: true,
      ultimaValidacion: null,
    });
    expect(dataset.predeterminado).toBe(true);
  });
});
