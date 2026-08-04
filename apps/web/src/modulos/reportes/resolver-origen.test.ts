import { describe, expect, test } from "vitest";
import { resolverOrigenVisual } from "./resolver-origen";

const tabla = {
  id: "t1",
  identificador: "proyecto.dataset.diaria",
  alias: "Diaria",
  campoFecha: "fecha",
  columnasObligatorias: ["fecha"],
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
      orden: 0,
      campoFecha: "mes",
      columnasObligatorias: ["mes"],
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
        tablas: [tabla],
        universos: [],
      })?.columnas,
    ).toEqual(["fecha"]));
  test("resuelve la tabla física más detallada del universo", () =>
    expect(
      resolverOrigenVisual({
        tipo: "universo",
        id: "u1",
        tablas: [],
        universos: [universo],
      }),
    ).toMatchObject({ campoFecha: "mes", columnas: ["mes", "total"] }));
  test("devuelve null si falta el universo", () =>
    expect(
      resolverOrigenVisual({
        tipo: "universo",
        id: "desconocido",
        tablas: [],
        universos: [universo],
      }),
    ).toBeNull());
});
