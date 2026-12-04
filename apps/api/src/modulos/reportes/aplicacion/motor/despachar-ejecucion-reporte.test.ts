import { describe, expect, it, vi } from "bun:test";
import type { EjecucionReportePersistida } from "../puertos/puerto-repositorio-reportes.js";
import { DespacharEjecucionReporte } from "./despachar-ejecucion-reporte.js";
import type { ConfiguracionMotorEjecucion } from "./tipos.js";

const workspace = JSON.parse(
  await Bun.file(
    new URL(
      "../../fixtures/automate-talend-workspace-sql.sanitized.json",
      import.meta.url,
    ),
  ).text(),
);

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

function ejecucion(
  cambios: Partial<EjecucionReportePersistida> = {},
): EjecucionReportePersistida {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    organizacionId: "org",
    tenantQlikId: "tenant",
    ejecutadoPorUsuarioId: "user",
    flujoIdQlik: "df",
    flujoNombreSnapshot: "Ventas",
    automatizacionIdQlik: "worker",
    hashDataflowSha256: "a".repeat(64),
    scriptDataflow: "SELECT 1;",
    sqlBigQueryCompilado: "SELECT 1",
    scriptExportacion: "EXPORT DATA AS SELECT 1",
    uriBaseGcs: "gs://bucket/ventas/",
    jobIdPrincipalBigQuery: "qlikr_1",
    bigqueryProjectId: "p",
    versionCompilador: 3,
    estado: "preparando",
    estadoDespacho: "pendiente",
    estadoReconciliacion: "pendiente",
    intentosDespacho: 0,
    ...cambios,
  };
}

function montar(error?: unknown) {
  const actual = ejecucion();
  const motor = {
    obtenerEjecucion: vi.fn(async () => actual),
    liberarWorkerSiTerminal: vi.fn(async () => undefined),
    actualizarEjecucionCondicional: vi.fn(
      async (_id: string, _donde: unknown, _cambios: Record<string, unknown>) =>
        true,
    ),
    reservarWorker: vi.fn(async () => true),
    confirmarDespacho: vi.fn(async () => true),
  };
  const qlik = {
    obtenerAutomatizacion: vi.fn(async () => ({
      id: "worker",
      name: "Worker",
      workspace: structuredClone(workspace),
    })),
    actualizarAutomatizacion: vi.fn(async () => undefined),
    ejecutarAutomatizacion: vi.fn(async () => {
      if (error) throw error;
      return { runId: "run-1" };
    }),
  };
  const despachador = new DespacharEjecucionReporte(
    motor as never,
    {
      resolverQlik: async () => ({ estado: "valida", qlik }),
      resolverGoogle: async () => ({ estado: "no_disponible" }),
    } as never,
    configuracion,
    {
      info: vi.fn(),
      advertencia: vi.fn(),
      error: vi.fn(),
    },
  );
  return { despachador, motor, qlik, actual };
}

const trabajo = {
  id: "t",
  organizacionId: "org",
  tenantQlikId: "tenant",
  ejecucionReporteId: "11111111-1111-4111-8111-111111111111",
  tipo: "despacho" as const,
  estado: "reservado" as const,
  intentos: 1,
  maxIntentos: 5,
  maxIntentosReconciliacion: 20,
  disponibleEn: new Date(),
  leaseHasta: new Date(),
  leasePropietario: "test",
  versionReserva: 1,
  ultimoErrorCodigo: null,
  ultimoErrorMensaje: null,
  creadoEn: new Date(),
  actualizadoEn: new Date(),
  finalizadoEn: null,
};

describe("despacho de ejecuciones", () => {
  it("registra resultado desconocido ante timeout sin marcar error", async () => {
    const { despachador, motor, qlik } = montar(
      Object.assign(new Error("timeout"), { estadoHttp: 504 }),
    );
    const demora = await despachador.ejecutar(trabajo);

    expect(qlik.ejecutarAutomatizacion).toHaveBeenCalledTimes(1);
    expect(demora).toBe(configuracion.intervaloDesconocidoMs);
    const cambios = motor.actualizarEjecucionCondicional.mock.calls.find(
      (llamada) => llamada[2]?.estadoDespacho === "resultado_desconocido",
    )?.[2];
    expect(cambios?.estado).toBeUndefined();
    expect(motor.confirmarDespacho).not.toHaveBeenCalled();
  });

  it("nunca repite el POST si ya existe intención de envío", async () => {
    const actual = ejecucion({ estadoDespacho: "enviando" });
    const motor = {
      obtenerEjecucion: vi.fn(async () => actual),
      liberarWorkerSiTerminal: vi.fn(async () => undefined),
    };
    const qlik = { ejecutarAutomatizacion: vi.fn() };
    const despachador = new DespacharEjecucionReporte(
      motor as never,
      { resolverQlik: async () => ({ estado: "valida", qlik }) } as never,
      configuracion,
      { info: vi.fn(), advertencia: vi.fn(), error: vi.fn() },
    );

    await despachador.ejecutar(trabajo);
    expect(qlik.ejecutarAutomatizacion).not.toHaveBeenCalled();
  });

  it("persiste el runId cuando el proveedor confirma el inicio", async () => {
    const { despachador, motor } = montar();
    const demora = await despachador.ejecutar(trabajo);

    expect(motor.confirmarDespacho).toHaveBeenCalledWith(
      "11111111-1111-4111-8111-111111111111",
      "run-1",
      expect.any(Date),
    );
    expect(demora).toBe(8_000);
  });

  it("marca rechazo definitivo ante un 4xx del proveedor", async () => {
    const { despachador, motor } = montar(
      Object.assign(new Error("inválido"), { estadoHttp: 422 }),
    );
    const demora = await despachador.ejecutar(trabajo);

    expect(demora).toBeNull();
    const cambios = motor.actualizarEjecucionCondicional.mock.calls.find(
      (llamada) => llamada[2]?.estado === "error",
    )?.[2];
    expect(cambios?.estadoDespacho).toBe("rechazado");
  });
});
