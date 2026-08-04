import { describe, expect, test } from "bun:test";
import {
  ConstructorConsultaReportes,
  construirConsultaDefinicion,
} from "./constructor-consulta-reportes";

describe("ConstructorConsultaReportes", () => {
  test("construye una consulta para una definición todavía no guardada", () => {
    expect(
      construirConsultaDefinicion({
        identificador: "proyecto.ventas.diarias",
        campoFecha: "fecha",
        columnasSeleccionadas: ["fecha", "total"],
        desde: "2026-08-01",
        hasta: "2026-08-03",
      }),
    ).toEqual({
      sql: "SELECT `fecha`, `total` FROM `proyecto.ventas.diarias` WHERE `fecha` BETWEEN @desde AND @hasta",
      parametros: { desde: "2026-08-01", hasta: "2026-08-03" },
    });
  });

  test("construye SQL parametrizado solo con identificadores del repositorio", async () => {
    const creador = new ConstructorConsultaReportes({
      obtenerDefinicion: async () => ({
        reporteId: "r1",
        propietarioId: "u1",
        identificador: "proyecto.ventas.diarias",
        campoFecha: "fecha",
        columnasPermitidas: ["fecha", "cliente", "total"],
        columnasSeleccionadas: ["fecha", "total"],
        columnasOrden: ["fecha", "cliente"],
        desde: "2026-08-01",
        hasta: "2026-08-03",
      }),
    });
    const consulta = await creador.construirConsultaAutorizada("u1", "r1");
    expect(consulta.sql).toBe(
      "SELECT `fecha`, `cliente`, `total` FROM `proyecto.ventas.diarias` WHERE `fecha` BETWEEN @desde AND @hasta",
    );
    expect(consulta.columnasOrden).toEqual(["fecha", "cliente"]);
    expect(consulta.parametros).toEqual({
      desde: "2026-08-01",
      hasta: "2026-08-03",
    });
  });

  test("rechaza columnas que ya no existen en el catálogo", async () => {
    const creador = new ConstructorConsultaReportes({
      obtenerDefinicion: async () => ({
        reporteId: "r1",
        propietarioId: "u1",
        identificador: "proyecto.ventas.diarias",
        campoFecha: "fecha",
        columnasPermitidas: ["fecha"],
        columnasSeleccionadas: ["fecha", "secreto"],
        desde: "2026-08-01",
        hasta: "2026-08-03",
      }),
    });
    await expect(
      creador.construirConsultaAutorizada("u1", "r1"),
    ).rejects.toThrow("ya no está autorizada");
  });

  test("deniega reportes ajenos", async () => {
    const creador = new ConstructorConsultaReportes({
      obtenerDefinicion: async () => ({
        reporteId: "r1",
        propietarioId: "u2",
        identificador: "p.d.t",
        campoFecha: "fecha",
        columnasPermitidas: ["fecha"],
        columnasSeleccionadas: ["fecha"],
        desde: "2026-08-01",
        hasta: "2026-08-03",
      }),
    });
    await expect(
      creador.construirConsultaAutorizada("u1", "r1"),
    ).rejects.toThrow("no encontrado");
  });
});
