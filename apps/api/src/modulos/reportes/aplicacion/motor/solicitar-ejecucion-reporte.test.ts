import { describe, expect, it, vi } from "bun:test";
import type { EntradaSolicitudPersistida } from "./puerto-motor-ejecucion.js";
import {
  SolicitarEjecucionReporte,
  alcanceIdempotencia,
} from "./solicitar-ejecucion-reporte.js";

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
  script = SCRIPT,
) {
  const qlik = {
    listarFlujos: vi.fn(async () => [
      { id: "df-1", appId: "app-1", name: "Ventas" },
    ]),
    obtenerScriptApp: vi.fn(async () => ({ script })),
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

describe("continuidad entre riesgo e idempotencia", () => {
  it("la confirmación de riesgo no crea dos ejecuciones", async () => {
    const riesgo = (
      await Bun.file(
        new URL(
          "../../fixtures/compiler-corpus/qlik/regression-bq-inventario-if-outer-join.qlik",
          import.meta.url,
        ),
      ).text()
    )
      .replace("OUTER JOIN", "FULL JOIN")
      .replaceAll("ID_UOP", "FECHA");
    const { caso, motor } = montar(undefined, riesgo);

    const primerError = await caso.ejecutar(entrada).catch((error) => error);
    expect(primerError).toMatchObject({
      codigo: "EXECUTION_RISK_CONFIRMATION_REQUIRED",
    });
    expect(motor.crearSolicitudIdempotente).not.toHaveBeenCalled();

    await caso.ejecutar({
      ...entrada,
      confirmacionRiesgo: {
        hashDataflowSha256: primerError.detalles.hashDataflowSha256,
      },
    });
    expect(motor.crearSolicitudIdempotente).toHaveBeenCalledTimes(1);
  });

  it("un Dataflow modificado invalida la confirmación anterior", async () => {
    const riesgo = (
      await Bun.file(
        new URL(
          "../../fixtures/compiler-corpus/qlik/regression-bq-inventario-if-outer-join.qlik",
          import.meta.url,
        ),
      ).text()
    )
      .replace("OUTER JOIN", "FULL JOIN")
      .replaceAll("ID_UOP", "FECHA");
    const { caso: inicial, motor } = montar(undefined, riesgo);
    const error = await inicial.ejecutar(entrada).catch((e) => e);
    const hashAnterior = error.detalles.hashDataflowSha256;

    const modificado = `${riesgo}\n// cambio posterior`;
    const { caso: cambiado } = montar(undefined, modificado);
    await expect(
      cambiado.ejecutar({
        ...entrada,
        confirmacionRiesgo: { hashDataflowSha256: hashAnterior },
      }),
    ).rejects.toMatchObject({ codigo: "EXECUTION_RISK_CONFIRMATION_REQUIRED" });
    expect(motor.crearSolicitudIdempotente).not.toHaveBeenCalled();
  });
});

it("el alcance de idempotencia separa organización, tenant, usuario y reporte", () => {
  const base = {
    organizacionId: "org",
    tenantId: "tenant",
    usuarioId: "user",
    flujoIdQlik: "df",
  };
  expect(alcanceIdempotencia(base)).not.toBe(
    alcanceIdempotencia({ ...base, tenantId: "otro" }),
  );
  expect(alcanceIdempotencia(base)).not.toBe(
    alcanceIdempotencia({ ...base, usuarioId: "otro" }),
  );
});
