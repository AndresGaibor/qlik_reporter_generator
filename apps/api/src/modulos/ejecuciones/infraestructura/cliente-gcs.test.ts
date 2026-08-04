import { describe, expect, test } from "bun:test";
import { construirObjetoReporte, resolverDestinoGcs } from "./cliente-gcs";

describe("destino GCS de ejecuciones", () => {
  test("resuelve bucket y prefijo de reportes", () => {
    expect(resolverDestinoGcs("bkt_dwh/POCs/TalendDescargados")).toEqual({
      bucketNombre: "bkt_dwh",
      prefijoObjetos: "POCs/TalendDescargados",
      prefijoReportes: "POCs/TalendDescargados/reportes",
    });
  });

  test("conserva reportes en la raíz cuando no hay prefijo", () => {
    expect(resolverDestinoGcs("bkt_dwh")).toEqual({
      bucketNombre: "bkt_dwh",
      prefijoObjetos: "",
      prefijoReportes: "reportes",
    });
  });

  test("construye el objeto bajo el reporte y la ejecución", () => {
    const destino = resolverDestinoGcs("gs://bkt_dwh/POCs/TalendDescargados/");

    expect(construirObjetoReporte(destino, "r1", "e1", "parte-001.csv")).toBe(
      "POCs/TalendDescargados/reportes/r1/e1/parte-001.csv",
    );
  });
});
