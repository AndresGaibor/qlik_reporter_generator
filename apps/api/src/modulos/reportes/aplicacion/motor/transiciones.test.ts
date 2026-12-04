import { describe, expect, it } from "bun:test";
import type { ConfiguracionMotorEjecucion } from "./tipos.js";
import {
  calcularProximoIntento,
  clasificarEstadoQlik,
  clasificarFalloDespacho,
  esEjecucionTerminal,
} from "./transiciones.js";

const configuracion: ConfiguracionMotorEjecucion = {
  activo: true,
  modo: "activo",
  usarDespachoLegacy: false,
  propietario: "test",
  intervaloReservaMs: 2_000,
  leaseMs: 60_000,
  concurrencia: 1,
  intervaloActivoMs: 8_000,
  intervaloDesconocidoMs: 25_000,
  intervaloCancelacionMs: 8_000,
  intervaloBloqueadoMs: 300_000,
  maxIntentos: 5,
  maxIntentosReconciliacion: 20,
  backoffBaseMs: 2_000,
  backoffMaximoMs: 120_000,
  apagadoMaximoMs: 15_000,
};

describe("transiciones del motor", () => {
  it("no interpreta un 5xx como rechazo definitivo", () => {
    expect(clasificarFalloDespacho({ estadoHttp: 503 })).toBe("desconocido");
    expect(clasificarFalloDespacho(new TypeError("fetch failed"))).toBe(
      "desconocido",
    );
  });

  it("solo trata errores 4xx como rechazo definitivo", () => {
    expect(clasificarFalloDespacho({ estadoHttp: 422 })).toBe("rechazado");
    expect(clasificarFalloDespacho({ estadoHttp: 403 })).toBe("rechazado");
  });

  it("clasifica estados de Qlik sin inventar estados nuevos", () => {
    expect(clasificarEstadoQlik("FINISHED")).toBe("finished");
    expect(clasificarEstadoQlik("failed")).toBe("error");
    expect(clasificarEstadoQlik("Stopped")).toBe("detenida");
    expect(clasificarEstadoQlik("running")).toBeNull();
  });

  it("considera terminales únicamente los estados públicos finales", () => {
    expect(esEjecucionTerminal("completada")).toBe(true);
    expect(esEjecucionTerminal("detenida")).toBe(true);
    expect(esEjecucionTerminal("cancelando")).toBe(false);
  });

  it("mantiene frecuencias conservadoras para resultados desconocidos", () => {
    const proxima = calcularProximoIntento(
      {
        id: "e",
        organizacionId: "o",
        tenantQlikId: "t",
        ejecutadoPorUsuarioId: null,
        flujoIdQlik: "f",
        flujoNombreSnapshot: "F",
        automatizacionIdQlik: "w",
        hashDataflowSha256: "a".repeat(64),
        scriptDataflow: "",
        sqlBigQueryCompilado: "",
        scriptExportacion: "",
        uriBaseGcs: "gs://b/",
        versionCompilador: 1,
        estado: "preparando",
        estadoDespacho: "resultado_desconocido",
        estadoReconciliacion: "reintentando",
      },
      configuracion,
    );
    expect(proxima.getTime()).toBeGreaterThan(Date.now() + 20_000);
  });
});
