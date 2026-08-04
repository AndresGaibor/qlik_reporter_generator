import { describe, expect, test } from "bun:test";
import { resolverTablaUniverso } from "./resolver-tabla-universo";
const universo = {
  tablas: [
    {
      orden: 0,
      tabla: {
        id: "d",
        identificador: "p.d.d",
        campoFecha: "fecha",
        columnas: ["fecha", "cliente", "total"],
      },
    },
    {
      orden: 1,
      tabla: {
        id: "s",
        identificador: "p.d.s",
        campoFecha: "semana",
        columnas: ["semana", "cliente", "total"],
      },
    },
    {
      orden: 2,
      tabla: {
        id: "m",
        identificador: "p.d.m",
        campoFecha: "mes",
        columnas: ["mes", "total"],
      },
    },
  ],
};
describe("resolverTablaUniverso", () => {
  test("selecciona la primera tabla compatible por orden", () => {
    expect(resolverTablaUniverso(universo, ["cliente", "total"]).id).toBe("d");
  });
  test("falla si ninguna tabla contiene todas las columnas", () => {
    expect(() =>
      resolverTablaUniverso(universo, ["cliente", "no_existe"]),
    ).toThrow("columnas");
  });
});
