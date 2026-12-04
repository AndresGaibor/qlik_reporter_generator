import { describe, expect, it, vi } from "bun:test";
import type { EntradaSolicitudPersistida } from "./puerto-motor-ejecucion.js";
import { SolicitarEjecucionReporte } from "./solicitar-ejecucion-reporte.js";

const SCRIPT =
  "LIB CONNECT TO [Google BigQuery:Prod]; SQL SELECT id FROM `p.d.t`;";
const workspace = JSON.parse(
  await Bun.file(
    new URL(
      "../../fixtures/automate-talend-workspace-sql.sanitized.json",
      import.meta.url,
    ),
  ).text(),
);

function montar(
  existente:
    | { hashSolicitud: string; respuesta?: Record<string, unknown> }
    | undefined,
) {
  const qlik = {
    listarFlujos: vi.fn(async () => [
      { id: "df-1", appId: "app-1", name: "Ventas" },
    ]),
    obtenerScriptApp: vi.fn(async () => ({ script: SCRIPT })),
  };
  const worker = { id: "worker-db", automatizacionIdQlik: "worker-1" };
  const motor = {
    crearSolicitudIdempotente: vi.fn(
      async (_entrada: EntradaSolicitudPersistida) =>
        existente
          ? {
              tipo: "existente" as const,
              registro: {
                organizacionId: "org",
                alcance: "alcance",
                clave: "clave-prueba-123",
                hashSolicitud: existente.hashSolicitud,
                estado: "completada" as const,
                estadoHttp: 202,
                respuesta: existente.respuesta,
              },
            }
          : {
              tipo: "creada" as const,
              ejecucion: { id: "e", estado: "preparando" },
              trabajo: { id: "t" },
            },
    ),
  };
  const caso = new SolicitarEjecucionReporte(
    motor as never,
    {
      projectId: "p",
      dataset: "d",
      credencialesJson: '{"type":"service_account"}',
      estimador: {
        estimarConsulta: vi.fn(async () => ({
          bytesProcesados: 1,
          costoEstimadoUsd: 0,
        })),
      },
    },
    { ejecutar: vi.fn(async () => worker) } as never,
    () => ({
      organizacionId: "org",
      tenantQlikId: "tenant",
      usuarioId: "user",
      usuarioIdQlik: "qlik",
      plantillaIdQlik: "base",
      plantillaNombre: "Base",
    }),
    qlik as never,
    () => "11111111-1111-4111-8111-111111111111",
  );
  return { caso, motor };
}

const entrada = {
  organizacionId: "org",
  tenantId: "tenant",
  flujoIdQlik: "df-1",
  usuarioId: "user",
  usuarioIdQlik: "qlik",
  claveIdempotencia: "clave-prueba-123",
  hashSolicitud: "a".repeat(64),
};

describe("solicitud idempotente de ejecución", () => {
  it("acepta sin runId remoto y persiste antes de despachar", async () => {
    const { caso, motor } = montar(undefined);
    const resultado = await caso.ejecutar(entrada);

    expect(resultado.estadoHttp).toBe(202);
    expect(resultado.runId).toBeNull();
    const solicitud = motor.crearSolicitudIdempotente.mock.calls[0]?.[0];
    expect(solicitud?.ejecucion.id).toBe(resultado.ejecucionReporteId);
    expect(solicitud?.idempotencia.clave).toBe(entrada.claveIdempotencia);
  });

  it("reutiliza la misma ejecución con la misma clave y hash", async () => {
    const { caso } = montar({
      hashSolicitud: entrada.hashSolicitud,
      respuesta: {
        ejecucionReporteId: "11111111-1111-4111-8111-111111111111",
        estado: "preparando",
        runId: null,
        carpetaDescargas: "ventas/",
      },
    });
    const resultado = await caso.ejecutar(entrada);
    expect(resultado.estadoHttp).toBe(200);
    expect(resultado.ejecucionReporteId).toBe(
      "11111111-1111-4111-8111-111111111111",
    );
  });

  it("rechaza la misma clave con parámetros distintos", async () => {
    const { caso } = montar({
      hashSolicitud: "b".repeat(64),
      respuesta: { ejecucionReporteId: "otra" },
    });
    await expect(caso.ejecutar(entrada)).rejects.toMatchObject({
      codigo: "EXECUTION_IDEMPOTENCY_CONFLICT",
      estadoHttp: 409,
    });
  });
});
