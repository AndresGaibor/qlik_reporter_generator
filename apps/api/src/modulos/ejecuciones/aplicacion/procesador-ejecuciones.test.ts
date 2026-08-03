import { describe, expect, test } from "bun:test";
import { ProcesadorEjecuciones } from "./procesador-ejecuciones";

describe("ProcesadorEjecuciones", () => {
  test("exporta secuencialmente, registra archivos y completa", async () => {
    const eventos: string[] = [];
    const procesador = new ProcesadorEjecuciones(
      {
        reclamar: async () => ({
          id: "e1",
          reporteId: "r1",
          usuarioId: "u1",
          estado: "procesando",
          intentos: 1,
        }),
        completar: async () => {
          eventos.push("completar");
        },
        fallar: async () => {
          eventos.push("fallar");
        },
      },
      {
        construirConsultaAutorizada: async () => ({
          reporteId: "r1",
          sql: "SELECT 1",
          parametros: {},
        }),
      },
      {
        exportar: async (_id, _consulta, opciones) => {
          expect(opciones.maximoFilasPorArchivo).toBe(1_000_000);
          eventos.push("exportar");
          return {
            filas: 2n,
            archivos: [
              {
                nombre: "parte-001.csv",
                objeto: "reportes/e1/parte-001.csv",
                bytes: 20n,
                filas: 2n,
                expiraEn: new Date(),
              },
            ],
          };
        },
      },
      {
        registrarArchivos: async () => {
          eventos.push("registrar");
        },
      },
    );
    expect(await procesador.procesarUno()).toBe(true);
    expect(eventos).toEqual(["exportar", "registrar", "completar"]);
  });

  test("marca fallo y libera la reserva cuando la exportación falla", async () => {
    let error = "";
    const procesador = new ProcesadorEjecuciones(
      {
        reclamar: async () => ({
          id: "e1",
          reporteId: "r1",
          usuarioId: "u1",
          estado: "procesando",
          intentos: 1,
        }),
        completar: async () => undefined,
        fallar: async (_id, mensaje) => {
          error = mensaje;
        },
      },
      {
        construirConsultaAutorizada: async () => ({
          reporteId: "r1",
          sql: "SELECT 1",
          parametros: {},
        }),
      },
      {
        exportar: async () => {
          throw new Error("BigQuery temporal");
        },
      },
      { registrarArchivos: async () => undefined },
    );
    expect(await procesador.procesarUno()).toBe(true);
    expect(error).toBe("BigQuery temporal");
  });

  test("no hace trabajo cuando la cola está vacía", async () => {
    const procesador = new ProcesadorEjecuciones(
      {
        reclamar: async () => null,
        completar: async () => undefined,
        fallar: async () => undefined,
      },
      {
        construirConsultaAutorizada: async () => {
          throw new Error();
        },
      },
      {
        exportar: async () => {
          throw new Error();
        },
      },
      { registrarArchivos: async () => undefined },
    );
    expect(await procesador.procesarUno()).toBe(false);
  });
});
