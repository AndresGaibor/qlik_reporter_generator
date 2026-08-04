import { describe, expect, test } from "bun:test";
import { validarCompatibilidadUniverso } from "./validador-compatibilidad";

const tabla = (entrada: {
  id: string;
  ubicacion?: string | null;
  campoFecha?: string | null;
  columnas: Array<{ nombre: string; tipo: string; modo?: string }>;
}) => ({
  id: entrada.id,
  alias: entrada.id,
  ubicacion: entrada.ubicacion ?? "US",
  campoFecha: entrada.campoFecha ?? "Fecha",
  columnas: entrada.columnas.map((columna) => ({
    ...columna,
    modo: columna.modo ?? "NULLABLE",
  })),
});

describe("compatibilidad de universos", () => {
  test("considera común solo un campo con nombre, tipo y modo iguales", () => {
    const resultado = validarCompatibilidadUniverso([
      tabla({
        id: "diaria",
        columnas: [
          { nombre: "Fecha", tipo: "DATE" },
          { nombre: "Venta", tipo: "NUMERIC" },
        ],
      }),
      tabla({
        id: "mensual",
        columnas: [
          { nombre: "Fecha", tipo: "DATE" },
          { nombre: "Venta", tipo: "STRING" },
        ],
      }),
    ]);
    expect(resultado.camposComunes.map((campo) => campo.nombre)).toEqual([
      "Fecha",
    ]);
    expect(resultado.errores[0]?.codigo).toBe("TIPO_INCOMPATIBLE");
    expect(resultado.compatible).toBe(false);
  });

  test("rechaza ubicaciones incompatibles y campos de fecha no temporales", () => {
    const resultado = validarCompatibilidadUniverso([
      tabla({
        id: "a",
        ubicacion: "US",
        columnas: [{ nombre: "Fecha", tipo: "DATE" }],
      }),
      tabla({
        id: "b",
        ubicacion: "EU",
        columnas: [{ nombre: "Fecha", tipo: "STRING" }],
      }),
    ]);
    expect(resultado.errores.map((error) => error.codigo)).toEqual(
      expect.arrayContaining([
        "UBICACION_INCOMPATIBLE",
        "CAMPO_FECHA_INVALIDO",
      ]),
    );
    expect(resultado.compatible).toBe(false);
  });
});
