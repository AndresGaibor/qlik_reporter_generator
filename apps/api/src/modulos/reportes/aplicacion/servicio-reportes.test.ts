import { describe, expect, test } from "bun:test";
import { ServicioReportes } from "./servicio-reportes";
const entrada = {
  nombre: "Ventas",
  descripcion: null,
  origen: {
    tipo: "tabla" as const,
    tablaId: "11111111-1111-4111-8111-111111111111",
  },
  columnas: ["fecha", "total"],
  rango: { desde: "2026-08-01", hasta: "2026-08-03" },
};
describe("ServicioReportes", () => {
  test("crear valida catálogo visible sin consultar BigQuery", async () => {
    let guardado = false;
    const servicio = new ServicioReportes(
      {
        crear: async () => {
          guardado = true;
          return { id: "r1" };
        },
        actualizar: async () => null,
        listar: async () => [],
        obtener: async () => null,
      },
      {
        resolverOrigenVisible: async () => ({
          tipo: "tabla",
          id: entrada.origen.tablaId,
          identificador: "proyecto.dataset.tabla",
          campoFecha: "fecha",
          columnas: ["fecha", "total"],
        }),
        obtenerVistaPrevia: async () => ({ columnas: [], filas: [] }),
      },
    );
    expect(await servicio.crear("u1", entrada)).toEqual({ id: "r1" });
    expect(guardado).toBe(true);
  });

  test("añade columnas obligatorias antes de guardar", async () => {
    let columnasGuardadas: string[] = [];
    const servicio = new ServicioReportes(
      {
        crear: async (_usuarioId, datos) => {
          columnasGuardadas = datos.columnas;
          return { id: "r1" };
        },
        actualizar: async () => null,
        listar: async () => [],
        obtener: async () => null,
      },
      {
        resolverOrigenVisible: async () => ({
          tipo: "tabla",
          id: entrada.origen.tablaId,
          identificador: "p.d.t",
          campoFecha: "fecha",
          columnas: ["fecha", "COD_UOP", "Codigo_de_Barras", "total"],
          columnasObligatorias: ["fecha", "COD_UOP", "Codigo_de_Barras"],
        }),
        obtenerVistaPrevia: async () => ({ columnas: [], filas: [] }),
      },
    );
    await servicio.crear("u1", { ...entrada, columnas: ["total"] });
    expect(columnasGuardadas).toEqual([
      "fecha",
      "COD_UOP",
      "Codigo_de_Barras",
      "total",
    ]);
  });

  test("estima costo con dry-run sin guardar ni crear una ejecución", async () => {
    let consultas = 0;
    let guardados = 0;
    const servicio = new ServicioReportes(
      {
        crear: async () => {
          guardados += 1;
          return { id: "r1" };
        },
        actualizar: async () => null,
        listar: async () => [],
        obtener: async () => null,
      },
      {
        resolverOrigenVisible: async () => ({
          tipo: "tabla",
          id: entrada.origen.tablaId,
          identificador: "proyecto.dataset.tabla",
          campoFecha: "fecha",
          columnas: ["fecha", "total"],
        }),
        obtenerVistaPrevia: async () => ({ columnas: [], filas: [] }),
      },
      {
        dryRun: async (consulta) => {
          consultas += 1;
          expect(consulta.sql).toContain("SELECT `fecha`, `total`");
          expect(consulta.parametros).toEqual({
            desde: "2026-08-01",
            hasta: "2026-08-03",
          });
          return { bytesEstimados: 1_000_000_000_000n };
        },
      },
      { precioPorTbMicros: 6_250_000n },
    );

    expect(await servicio.estimar("u1", entrada)).toEqual({
      bytesEstimados: "1000000000000",
      costoMicros: "6250000",
    });
    expect(consultas).toBe(1);
    expect(guardados).toBe(0);
  });

  test("deniega actualizar después de revocar permiso", async () => {
    const servicio = new ServicioReportes(
      {
        crear: async () => ({ id: "r1" }),
        actualizar: async () => ({ id: "r1" }),
        listar: async () => [],
        obtener: async () => ({ id: "r1", propietarioId: "u1" }),
      },
      {
        resolverOrigenVisible: async () => null,
        obtenerVistaPrevia: async () => ({ columnas: [], filas: [] }),
      },
    );
    await expect(servicio.actualizar("u1", "r1", entrada)).rejects.toThrow(
      "permiso",
    );
  });

  test("lista únicamente por propietario", async () => {
    let propietario: string | undefined;
    const servicio = new ServicioReportes(
      {
        crear: async () => ({ id: "r1" }),
        actualizar: async () => null,
        listar: async (id) => {
          propietario = id;
          return [];
        },
        obtener: async () => null,
      },
      {
        resolverOrigenVisible: async () => null,
        obtenerVistaPrevia: async () => ({ columnas: [], filas: [] }),
      },
    );
    await servicio.listar("u2");
    expect(propietario).toBe("u2");
  });
  test("administrador lista y consulta reportes de toda la organización", async () => {
    const filtros: Array<string | undefined> = [];
    const servicio = new ServicioReportes(
      {
        crear: async () => ({ id: "r1" }),
        actualizar: async () => null,
        listar: async (propietarioId?: string) => {
          filtros.push(propietarioId);
          return [];
        },
        obtener: async () => ({ id: "r1", propietarioId: "u1" }),
      },
      {
        resolverOrigenVisible: async () => null,
        obtenerVistaPrevia: async () => ({ columnas: [], filas: [] }),
      },
    );

    await servicio.listar("admin", true);
    expect((await servicio.obtener("admin", "r1", true)).id).toBe("r1");
    expect(filtros).toEqual([undefined]);
  });
});
