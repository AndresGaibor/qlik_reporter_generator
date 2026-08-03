import { describe, expect, test } from "vitest";
import { resolverOrigenVisual } from "./resolver-origen";

const tabla = {
  id: "t1",
  identificador: "proyecto.dataset.diaria",
  alias: "Diaria",
  campoFecha: "fecha",
  columnas: [
    {
      nombre: "fecha",
      tipo: "DATE",
      modo: "NULLABLE",
      descripcion: null,
      ordinal: 0,
    },
  ],
};
const universo = {
  id: "u1",
  nombre: "Ventas",
  descripcion: null,
  tablas: [
    {
      tablaId: "t2",
      alias: "Mensual",
      granularidad: "mensual" as const,
      orden: 0,
      campoFecha: "mes",
      columnas: ["mes", "total"],
    },
  ],
};

describe("resolverOrigenVisual", () => {
  test("resuelve una tabla publicada", () =>
    expect(
      resolverOrigenVisual({
        tipo: "tabla",
        id: "t1",
        granularidad: "diaria",
        tablas: [tabla],
        universos: [],
      })?.columnas,
    ).toEqual(["fecha"]));
  test("resuelve la tabla física del universo por granularidad", () =>
    expect(
      resolverOrigenVisual({
        tipo: "universo",
        id: "u1",
        granularidad: "mensual",
        tablas: [],
        universos: [universo],
      }),
    ).toMatchObject({ campoFecha: "mes", columnas: ["mes", "total"] }));
  test("devuelve null si falta granularidad", () =>
    expect(
      resolverOrigenVisual({
        tipo: "universo",
        id: "u1",
        granularidad: "diaria",
        tablas: [],
        universos: [universo],
      }),
    ).toBeNull());
});
