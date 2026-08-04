import { expect, test } from "bun:test";
import { esquemaPublicarTabla, esquemaTablaPublicada } from ".";

test("acepta columnas obligatorias ordenadas al publicar", () => {
  expect(
    esquemaPublicarTabla.parse({
      alias: "Ventas",
      campoFecha: "Fecha",
      columnasObligatorias: ["COD_UOP", "Codigo_de_Barras"],
    }).columnasObligatorias,
  ).toEqual(["COD_UOP", "Codigo_de_Barras"]);
});

test("expone columnas obligatorias en una tabla publicada", () => {
  const tabla = esquemaTablaPublicada.parse({
    id: "11111111-1111-4111-8111-111111111111",
    identificador: "p.d.t",
    alias: "Ventas",
    campoFecha: "Fecha",
    columnasObligatorias: ["Fecha", "COD_UOP", "Codigo_de_Barras"],
    columnas: [],
  });
  expect(tabla.columnasObligatorias[0]).toBe("Fecha");
});
