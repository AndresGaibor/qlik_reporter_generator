import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as esquema from "../../../plataforma/persistencia/esquema.js";
import { RepositorioMotorPostgres } from "./repositorio-motor-postgres.js";

const url = process.env.TEST_DATABASE_URL;
const saltar = !url;
const orgId = randomUUID();
const tenantId = randomUUID();
const usuarioId = randomUUID();
const ejecucionA = randomUUID();
const ejecucionB = randomUUID();
const clave = randomUUID();
const host = `test-${randomUUID()}.qlikcloud.com`;
const cliente = url ? postgres(url, { max: 10 }) : null;
const db = cliente ? drizzle(cliente, { schema: esquema }) : null;

function entrada(
  id: string,
  claveIdempotencia = clave,
  automatizacion = "worker-2",
) {
  return {
    idempotencia: {
      organizacionId: orgId,
      alcance: `test:${orgId}`,
      clave: claveIdempotencia,
      hashSolicitud: "a".repeat(64),
      expiraEn: new Date(Date.now() + 60_000),
    },
    ejecucion: {
      id,
      organizacionId: orgId,
      tenantQlikId: tenantId,
      ejecutadoPorUsuarioId: usuarioId,
      flujoIdQlik: "df-1",
      flujoNombreSnapshot: "Ventas",
      automatizacionIdQlik: automatizacion,
      hashDataflowSha256: "a".repeat(64),
      scriptDataflow: "SELECT 1;",
      sqlBigQueryCompilado: "SELECT 1",
      scriptExportacion: "EXPORT DATA AS SELECT 1",
      uriBaseGcs: "gs://bucket/ventas/",
      estado: "preparando" as const,
      versionCompilador: 3,
    },
    respuestaAceptada: { ejecucionReporteId: id, runId: null },
  };
}

describe.skipIf(saltar)("motor con PostgreSQL real", () => {
  beforeAll(async () => {
    if (!db) return;
    await db.insert(esquema.organizaciones).values({
      id: orgId,
      nombre: "Org test",
    });
    await db.insert(esquema.tenantsQlik).values({
      id: tenantId,
      organizacionId: orgId,
      tenantIdQlik: tenantId,
      host,
      nombre: "Tenant test",
    });
    await db.insert(esquema.usuarios).values({
      id: usuarioId,
      nombre: "Usuario test",
    });
  });

  afterAll(async () => {
    if (!db) return;
    await db
      .delete(esquema.trabajosEjecucion)
      .where(eq(esquema.trabajosEjecucion.organizacionId, orgId));
    await db
      .delete(esquema.solicitudesIdempotentes)
      .where(eq(esquema.solicitudesIdempotentes.organizacionId, orgId));
    await db
      .delete(esquema.ejecucionesReportes)
      .where(eq(esquema.ejecucionesReportes.organizacionId, orgId));
    await db.delete(esquema.usuarios).where(eq(esquema.usuarios.id, usuarioId));
    await db
      .delete(esquema.tenantsQlik)
      .where(eq(esquema.tenantsQlik.organizacionId, orgId));
    await db
      .delete(esquema.organizaciones)
      .where(eq(esquema.organizaciones.id, orgId));
    await cliente?.end();
  });

  it("dos solicitudes simultáneas con la misma clave crean una sola ejecución", async () => {
    if (!db || !cliente) return;
    const repo = new RepositorioMotorPostgres(db);
    const resultados = await Promise.all([
      repo.crearSolicitudIdempotente(entrada(ejecucionA)),
      repo.crearSolicitudIdempotente(entrada(ejecucionA)),
    ]);
    expect(resultados.filter((r) => r.tipo === "creada")).toHaveLength(1);
    expect(resultados.filter((r) => r.tipo === "existente")).toHaveLength(1);
    const filas = await cliente<{ cantidad: number }[]>`
      SELECT count(*)::int AS cantidad
      FROM ejecuciones_reportes
      WHERE clave_idempotencia = ${clave}
    `;
    expect(filas[0]?.cantidad).toBe(1);
  });

  it("un lease vencido no permite que el propietario anterior complete el trabajo", async () => {
    if (!db || !cliente) return;
    const repo = new RepositorioMotorPostgres(db);
    const trabajo = await repo.reservarSiguienteTrabajo("proceso-a", 1_000);
    expect(trabajo).not.toBeNull();
    if (!trabajo) return;

    await cliente`
      UPDATE trabajos_ejecucion
      SET lease_hasta = now() - interval '1 second'
      WHERE id = ${trabajo.id}
    `;
    const nuevo = await repo.reservarSiguienteTrabajo("proceso-b", 60_000);
    expect(nuevo?.id).toBe(trabajo.id);
    expect(nuevo?.versionReserva).toBeGreaterThan(trabajo.versionReserva);
    expect(
      await repo.completarTrabajo(trabajo.id, trabajo.versionReserva),
    ).toBe(false);
    expect(
      await repo.completarTrabajo(
        trabajo.id,
        nuevo?.versionReserva ?? trabajo.versionReserva,
      ),
    ).toBe(true);
  });

  it("sostiene 25 solicitudes y reservas concurrentes en PostgreSQL", async () => {
    if (!db) return;
    const repo = new RepositorioMotorPostgres(db);
    const ids = Array.from({ length: 25 }, () => randomUUID());
    const inicioSolicitudes = performance.now();
    await Promise.all(
      ids.map((id) =>
        repo.crearSolicitudIdempotente(
          entrada(id, randomUUID(), "worker-bench"),
        ),
      ),
    );
    const duracionSolicitudes = performance.now() - inicioSolicitudes;

    const inicioReservas = performance.now();
    const segundoRepo = new RepositorioMotorPostgres(db);
    const reservados = await Promise.all(
      Array.from({ length: 25 }, (_, indice) =>
        (indice % 2 === 0 ? repo : segundoRepo).reservarSiguienteTrabajo(
          `proceso-${indice}`,
          30_000,
        ),
      ),
    );
    const duracionReservas = performance.now() - inicioReservas;
    expect(new Set(reservados.filter(Boolean).map((t) => t?.id)).size).toBe(25);
    console.log(
      JSON.stringify({
        escenario: "25_concurrentes",
        duracionSolicitudesMs: Math.round(duracionSolicitudes),
        duracionReservasMs: Math.round(duracionReservas),
      }),
    );
    expect(duracionSolicitudes).toBeLessThan(15_000);
    expect(duracionReservas).toBeLessThan(15_000);
    const metricas = await repo.obtenerMetricas();
    expect(metricas.trabajosReservados).toBeGreaterThanOrEqual(25);
    expect(metricas.ejecucionesActivas).toBeGreaterThanOrEqual(25);
  });

  it("solo una ejecución activa reserva el mismo worker", async () => {
    if (!db || !cliente) return;
    const repo = new RepositorioMotorPostgres(db);
    expect(await repo.reservarWorker(ejecucionA, "worker-2", 60_000)).toBe(
      true,
    );
    await db.insert(esquema.ejecucionesReportes).values({
      ...entrada(ejecucionB).ejecucion,
      id: ejecucionB,
      automatizacionIdQlik: "worker-2",
    });
    expect(await repo.reservarWorker(ejecucionB, "worker-2", 60_000)).toBe(
      false,
    );
    await cliente`
      UPDATE ejecuciones_reportes SET estado = 'completada'
      WHERE id = ${ejecucionA}
    `;
    expect(await repo.reservarWorker(ejecucionB, "worker-2", 60_000)).toBe(
      true,
    );
  });
});
