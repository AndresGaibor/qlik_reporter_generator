import { describe, expect, test } from "bun:test";
import { filtrarUniversosVisibles } from "./universos-visibles";

const universos = [
  { id: "u1", nombre: "Ventas", permiso: true },
  { id: "u2", nombre: "Compras", permiso: false },
];

describe("universos visibles", () => {
  test("administrador ve todos", () =>
    expect(filtrarUniversosVisibles(universos, true).map((u) => u.id)).toEqual([
      "u1",
      "u2",
    ]));
  test("usuario ve solo los asignados", () =>
    expect(filtrarUniversosVisibles(universos, false).map((u) => u.id)).toEqual(
      ["u1"],
    ));
});
