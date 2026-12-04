import { describe, expect, it } from "bun:test";
import type { EntradaIncidente } from "./puertos/repositorio-diagnostico.js";
import { ServicioDiagnostico } from "./servicio-diagnostico.js";

function crearRepositorio() {
  const entradas: EntradaIncidente[] = [];
  return {
    entradas,
    repositorio: {
      registrarIncidente: async (entrada: EntradaIncidente) => {
        entradas.push(entrada);
        return {
          id: `inc-${entradas.length}`,
          referencia: entrada.referenciaPublica,
          ocurrencias: entradas.length,
          estado: "abierto" as const,
        };
      },
      obtenerIncidente: async () => null,
      obtenerEjecucionScope: async () => null,
      obtenerScopeTenant: async () => ({ organizacionId: "org-1" }),
      solicitarReconciliacion: async () => true,
      registrarAccionIncidente: async () => null,
      listarIncidentes: async () => ({
        elementos: [],
        total: 0,
        pagina: 1,
        tamanoPagina: 25,
      }),
      resumenIncidentes: async () => ({
        abiertos: 0,
        reconocidos: 0,
        enRecuperacion: 0,
        requiereRevision: 0,
        resueltosEnPeriodo: 0,
        periodoDesde: new Date().toISOString(),
        periodoHasta: new Date().toISOString(),
      }),
      reconocerIncidente: async () => null,
      cerrarIncidente: async () => null,
      listarIntentos: async () => ({
        elementos: [],
        total: 0,
        pagina: 1,
        tamanoPagina: 25,
      }),
      obtenerIntento: async () => null,
      listarAuditoria: async () => ({
        elementos: [],
        total: 0,
        pagina: 1,
        tamanoPagina: 25,
      }),
      crearIntento: async () => ({ id: "i-1", referencia: "ACC-1" }),
      actualizarIntento: async () => undefined,
    },
  };
}

describe("ServicioDiagnostico", () => {
  it("clasifica un 401 de Talend como autenticación y conserva la referencia", async () => {
    const { repositorio, entradas } = crearRepositorio();
    const servicio = new ServicioDiagnostico(repositorio as never);
    const resultado = await servicio.registrarError({
      codigo: "TALEND_AUTENTICACION",
      estadoHttp: 401,
      servicio: "talend",
      operacion: "despacho",
      organizacionId: "org-1",
      tenantQlikId: "tenant-1",
      detalle: { token: "secreto", mensaje: "401 invalid token" },
    });

    expect(resultado?.referencia.startsWith("INC-")).toBe(true);
    expect(entradas).toHaveLength(1);
    expect(entradas[0]?.categoria).toBe("autenticacion");
    expect(entradas[0]?.servicio).toBe("talend");
    expect(entradas[0]?.evento.detalleSanitizado?.token).toBe("[redactado]");
  });

  it("agrupa por tenant pero separa ejecuciones cuando se solicita", async () => {
    const { repositorio, entradas } = crearRepositorio();
    const servicio = new ServicioDiagnostico(repositorio as never);
    const base = {
      codigo: "ERROR_INTERNO",
      estadoHttp: 500,
      operacion: "reconciliacion",
      entidadTipo: "ejecucion",
      entidadId: "e-1",
    };
    await servicio.registrarError({ ...base, tenantQlikId: "tenant-1" });
    await servicio.registrarError({ ...base, tenantQlikId: "tenant-1" });
    await servicio.registrarError({ ...base, tenantQlikId: "tenant-2" });
    await servicio.registrarError({
      ...base,
      tenantQlikId: "tenant-1",
      ejecucionId: "e-2",
      agruparPorEjecucion: true,
    });

    expect(entradas[0]?.huellaAgrupacion).toBe(entradas[1]?.huellaAgrupacion);
    expect(entradas[0]?.huellaAgrupacion).not.toBe(
      entradas[2]?.huellaAgrupacion,
    );
    expect(entradas[3]?.huellaAgrupacion).not.toBe(
      entradas[0]?.huellaAgrupacion,
    );
  });

  it("separa el alcance global del administrado", () => {
    const { repositorio } = crearRepositorio();
    const servicio = new ServicioDiagnostico(repositorio as never);
    expect(
      servicio.construirScope({
        esSuperadmin: false,
        usuarioId: "u-1",
        membresias: [
          { organizacionId: "org-1", organizacionNombre: "Uno", rol: "admin" },
          {
            organizacionId: "org-2",
            organizacionNombre: "Dos",
            rol: "usuario",
          },
        ],
      }),
    ).toEqual({ organizacionIds: ["org-1"], incluirGlobales: false });
    expect(
      servicio.construirScope({ esSuperadmin: true, membresias: [] }).todas,
    ).toBe(true);
  });
});
