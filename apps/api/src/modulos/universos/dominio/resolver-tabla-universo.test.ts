import { describe, expect, test } from "bun:test";
import { resolverTablaUniverso } from "./resolver-tabla-universo";
const universo = {
  tablas: [
    {
      granularidad: "diaria" as const,
      orden: 0,
      tabla: { id: "d", columnas: ["fecha", "cliente", "total"] },
    },
    {
      granularidad: "semanal" as const,
      orden: 1,
      tabla: { id: "s", columnas: ["semana", "cliente", "total"] },
    },
    {
      granularidad: "mensual" as const,
      orden: 2,
      tabla: { id: "m", columnas: ["mes", "total"] },
    },
  ],
};
describe("resolverTablaUniverso", () => {
  test("selecciona la granularidad solicitada", () => {
    expect(
      resolverTablaUniverso(universo, "semanal", ["cliente", "total"]).id,
    ).toBe("s");
  });
  test("falla si la tabla resuelta no contiene todas las columnas", () => {
    expect(() =>
      resolverTablaUniverso(universo, "mensual", ["cliente", "total"]),
    ).toThrow("columnas");
  });
});
