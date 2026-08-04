import { describe, expect, test } from "bun:test";
import {
  construirScriptExportacionCsv,
  mapearArchivosExportados,
  validarMaximoFilasPorArchivo,
} from "./exportador-bigquery-gcs";

describe("script nativo de exportación BigQuery", () => {
  test("materializa una instantánea y exporta bloques exactos", () => {
    const script = construirScriptExportacionCsv({
      sql: "SELECT Fecha, Venta FROM `proyecto.dataset.ventas` WHERE Fecha = @fecha;",
      uriBase: "gs://bkt_dwh/POCs/TalendDescargados/reportes/ejecucion-1",
      columnasOrden: ["Fecha", "COD_UOP", "Codigo_de_Barras"],
    });

    expect(script).toContain("CREATE TEMP TABLE export_rows");
    expect(script).toContain(
      "ROW_NUMBER() OVER (ORDER BY `Fecha`, `COD_UOP`, `Codigo_de_Barras`)",
    );
    expect(script).toContain("DIV(__reportes_export_row_number - 1, max_rows)");
    expect(script).toContain("WHILE current_part < num_parts DO");
    expect(script).toContain(
      "uri = 'gs://bkt_dwh/POCs/TalendDescargados/reportes/ejecucion-1/parte-%s-*.csv.gz'",
    );
    expect(script).toContain("compression = 'GZIP'");
    expect(script).toContain("field_delimiter = '|'");
    expect(script).toContain("header = true");
    expect(script).toContain(
      "SELECT * EXCEPT (__reportes_export_row_number, __reportes_export_part)",
    );
    expect(script).not.toContain("@fecha;");
  });

  test("nunca permite superar un millón de filas", () => {
    expect(validarMaximoFilasPorArchivo(1_000_000)).toBe(1_000_000);
    expect(() => validarMaximoFilasPorArchivo(1_000_001)).toThrow("1.000.000");
  });
});

describe("metadatos de objetos exportados", () => {
  test("asigna filas exactas cuando cada bloque tiene un solo shard", () => {
    const archivos = mapearArchivosExportados({
      objetos: [
        {
          nombre:
            "POCs/TalendDescargados/reportes/e1/parte-001-000000000000.csv",
          bytes: "100",
        },
        {
          nombre:
            "POCs/TalendDescargados/reportes/e1/parte-002-000000000000.csv",
          bytes: "50",
        },
      ],
      totalFilas: 1_500_000n,
      maximoFilasPorArchivo: 1_000_000,
      expiraEn: new Date("2026-08-05T12:00:00.000Z"),
    });

    expect(archivos.map((archivo) => archivo.filas)).toEqual([
      1_000_000n,
      500_000n,
    ]);
    expect(archivos[0]?.nombre).toBe("parte-001-000000000000.csv");
  });

  test("no inventa el reparto de filas cuando BigQuery crea varios shards", () => {
    const archivos = mapearArchivosExportados({
      objetos: [
        { nombre: "reportes/e1/parte-001-000000000000.csv", bytes: "100" },
        { nombre: "reportes/e1/parte-001-000000000001.csv", bytes: "90" },
      ],
      totalFilas: 1_000_000n,
      maximoFilasPorArchivo: 1_000_000,
      expiraEn: new Date("2026-08-05T12:00:00.000Z"),
    });

    expect(archivos.map((archivo) => archivo.filas)).toEqual([0n, 0n]);
  });
});
