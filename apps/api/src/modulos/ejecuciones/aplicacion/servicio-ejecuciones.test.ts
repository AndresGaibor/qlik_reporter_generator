import { describe, expect, test } from "bun:test";
import { ServicioEjecuciones } from "./servicio-ejecuciones";

describe("ServicioEjecuciones", () => {
  test("hace dry-run y reserva al crear la ejecución", async () => {
    const llamadas: string[] = [];
    const servicio = new ServicioEjecuciones(
      {
        construirConsultaAutorizada: async () => ({
          sql: "SELECT fecha, total FROM `p.d.t` WHERE fecha BETWEEN @desde AND @hasta",
          parametros: { desde: "2026-08-01", hasta: "2026-08-03" },
          reporteId: "r1",
        }),
      },
      { dryRun: async () => ({ bytesEstimados: 1_000_000_000_000n }) },
      {
        buscarReutilizable: async () => null,
        reservarYCrear: async (entrada) => {
          llamadas.push(`${entrada.usuarioId}:${entrada.costoMicros}`);
          return { id: "e1" };
        },
        obtener: async () => null,
        listar: async () => [],
        crearManifiesto: async () => ({
          descargaId: crypto.randomUUID(),
          archivos: [],
        }),
      },
      { precioPorTbMicros: 6_250_000n },
    );
    expect(await servicio.ejecutar("u1", "r1")).toEqual({
      id: "e1",
      reutilizada: false,
    });
    expect(llamadas).toEqual(["u1:6250000"]);
  });

  test("reutiliza la ejecución cuando los archivos de la misma consulta siguen disponibles", async () => {
    let dryRuns = 0;
    let reservas = 0;
    const servicio = new ServicioEjecuciones(
      {
        construirConsultaAutorizada: async () => ({
          sql: "SELECT 1",
          parametros: { desde: "2026-06-01" },
          reporteId: "r1",
        }),
      },
      {
        dryRun: async () => {
          dryRuns += 1;
          return { bytesEstimados: 10n };
        },
      },
      {
        buscarReutilizable: async ({ consultaHash }) => {
          expect(consultaHash).toHaveLength(64);
          return { id: "e-existente" };
        },
        reservarYCrear: async () => {
          reservas += 1;
          return { id: "e-nueva" };
        },
        obtener: async () => null,
        listar: async () => [],
        crearManifiesto: async () => ({
          descargaId: crypto.randomUUID(),
          archivos: [],
        }),
      },
      { precioPorTbMicros: 6_250_000n },
    );

    expect(await servicio.ejecutar("u1", "r1")).toEqual({
      id: "e-existente",
      reutilizada: true,
    });
    expect(dryRuns).toBe(0);
    expect(reservas).toBe(0);
  });

  test("crea otra ejecución cuando Storage ya no conserva los archivos", async () => {
    let dryRuns = 0;
    const servicio = new ServicioEjecuciones(
      {
        construirConsultaAutorizada: async () => ({
          sql: "SELECT 1",
          parametros: {},
          reporteId: "r1",
        }),
      },
      {
        dryRun: async () => {
          dryRuns += 1;
          return { bytesEstimados: 10n };
        },
      },
      {
        buscarReutilizable: async () => null,
        reservarYCrear: async () => ({ id: "e-nueva" }),
        obtener: async () => null,
        listar: async () => [],
        crearManifiesto: async () => ({
          descargaId: crypto.randomUUID(),
          archivos: [],
        }),
      },
      { precioPorTbMicros: 6_250_000n },
    );

    expect(await servicio.ejecutar("u1", "r1")).toEqual({
      id: "e-nueva",
      reutilizada: false,
    });
    expect(dryRuns).toBe(1);
  });

  test("no reserva si el dry-run supera el límite", async () => {
    let reservado = false;
    const servicio = new ServicioEjecuciones(
      {
        construirConsultaAutorizada: async () => ({
          sql: "SELECT 1",
          parametros: {},
          reporteId: "r1",
        }),
      },
      { dryRun: async () => ({ bytesEstimados: 2_000_000_000_000n }) },
      {
        buscarReutilizable: async () => null,
        reservarYCrear: async () => {
          reservado = true;
          throw new Error("no debe llamarse");
        },
        obtener: async () => null,
        listar: async () => [],
        crearManifiesto: async () => ({
          descargaId: crypto.randomUUID(),
          archivos: [],
        }),
      },
      { precioPorTbMicros: 6_250_000n, limiteEjecucionMicros: 10_000_000n },
    );
    await expect(servicio.ejecutar("u1", "r1")).rejects.toThrow("ejecución");
    expect(reservado).toBe(false);
  });

  test("solo entrega manifiesto de ejecución propia y completada", async () => {
    const servicio = new ServicioEjecuciones(
      {
        construirConsultaAutorizada: async () => {
          throw new Error();
        },
      },
      { dryRun: async () => ({ bytesEstimados: 0n }) },
      {
        buscarReutilizable: async () => null,
        reservarYCrear: async () => ({ id: "e1" }),
        obtener: async () => ({
          id: "e1",
          usuarioId: "u1",
          reporteId: "r1",
          estado: "completada" as const,
          bytesEstimados: "10",
          costoMicros: "1",
          filas: "1",
          archivos: [],
          error: null,
          creadaEn: "2026-08-03T12:00:00.000Z",
        }),
        listar: async () => [],
        crearManifiesto: async () => ({
          descargaId: "11111111-1111-4111-8111-111111111111",
          archivos: [
            {
              nombre: "parte-001.csv",
              tamano: 10,
              url: "https://storage.example/file",
            },
          ],
        }),
      },
      { precioPorTbMicros: 6_250_000n },
    );
    expect(
      (await servicio.solicitarDescarga("u1", "e1")).archivos,
    ).toHaveLength(1);
    await expect(servicio.solicitarDescarga("u2", "e1")).rejects.toThrow(
      "no encontrada",
    );
  });
  test("obtener devuelve archivos sin exponer el identificador interno del usuario", async () => {
    const servicio = new ServicioEjecuciones(
      {
        construirConsultaAutorizada: async () => {
          throw new Error();
        },
      },
      { dryRun: async () => ({ bytesEstimados: 0n }) },
      {
        buscarReutilizable: async () => null,
        reservarYCrear: async () => ({ id: "e1" }),
        obtener: async () => ({
          id: "e1",
          usuarioId: "u1",
          reporteId: "r1",
          estado: "completada" as const,
          bytesEstimados: "10",
          costoMicros: "2",
          filas: "1",
          archivos: [{ nombre: "parte-001.csv", tamano: 10, filas: 1 }],
          error: null,
          creadaEn: "2026-08-03T12:00:00.000Z",
        }),
        listar: async () => [],
        crearManifiesto: async () => ({
          descargaId: crypto.randomUUID(),
          archivos: [],
        }),
      },
      { precioPorTbMicros: 6_250_000n },
    );

    const resultado = await servicio.obtener("u1", "e1");
    expect(resultado.archivos).toHaveLength(1);
    expect("usuarioId" in resultado).toBe(false);
  });

  test("lista historial propio y permite al administrador listar toda la organización", async () => {
    const argumentos: Array<string | undefined> = [];
    const servicio = new ServicioEjecuciones(
      {
        construirConsultaAutorizada: async () => {
          throw new Error();
        },
      },
      { dryRun: async () => ({ bytesEstimados: 0n }) },
      {
        buscarReutilizable: async () => null,
        reservarYCrear: async () => ({ id: "e1" }),
        obtener: async () => null,
        listar: async (usuarioId?: string) => {
          argumentos.push(usuarioId);
          return [];
        },
        crearManifiesto: async () => ({
          descargaId: crypto.randomUUID(),
          archivos: [],
        }),
      },
      { precioPorTbMicros: 6_250_000n },
    );

    await servicio.listar("u1", false);
    await servicio.listar("admin", true);
    expect(argumentos).toEqual(["u1", undefined]);
  });

  test("administrador consulta una ejecución ajena sin exponer propietario", async () => {
    const servicio = new ServicioEjecuciones(
      {
        construirConsultaAutorizada: async () => {
          throw new Error();
        },
      },
      { dryRun: async () => ({ bytesEstimados: 0n }) },
      {
        buscarReutilizable: async () => null,
        reservarYCrear: async () => ({ id: "e1" }),
        obtener: async () => ({
          id: "e1",
          usuarioId: "u1",
          reporteId: "r1",
          estado: "completada" as const,
          bytesEstimados: "10",
          costoMicros: "1",
          filas: "1",
          archivos: [],
          error: null,
          creadaEn: "2026-08-03T12:00:00.000Z",
        }),
        listar: async () => [],
        crearManifiesto: async () => ({
          descargaId: crypto.randomUUID(),
          archivos: [],
        }),
      },
      { precioPorTbMicros: 6_250_000n },
    );

    const resultado = await servicio.obtener("admin", "e1", true);
    expect(resultado.id).toBe("e1");
    expect("usuarioId" in resultado).toBe(false);
  });
});
