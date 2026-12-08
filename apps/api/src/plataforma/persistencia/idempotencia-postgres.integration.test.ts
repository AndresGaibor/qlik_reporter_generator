import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as esquema from "./esquema.js";
import { IdempotenciaPostgres } from "./idempotencia-postgres.js";

const url = process.env.TEST_DATABASE_URL;
const saltar = !url;
const orgId = randomUUID();
const cliente = url ? postgres(url, { max: 4 }) : null;
const dbPrueba = cliente ? drizzle(cliente, { schema: esquema }) : null;

describe.skipIf(saltar)(
  "reserva durable de espacios con PostgreSQL real",
  () => {
    const idempotencia = new IdempotenciaPostgres(dbPrueba ?? undefined);
    const alcance = `test:${orgId}`;
    const clave = randomUUID();

    beforeAll(async () => {
      if (!dbPrueba) return;
      await dbPrueba.insert(esquema.organizaciones).values({
        id: orgId,
        nombre: "Org reserva espacios",
      });
    });

    afterAll(async () => {
      if (!dbPrueba) return;
      await dbPrueba
        .delete(esquema.solicitudesIdempotentes)
        .where(eq(esquema.solicitudesIdempotentes.organizacionId, orgId));
      await dbPrueba
        .delete(esquema.organizaciones)
        .where(eq(esquema.organizaciones.id, orgId));
      await cliente?.end({ timeout: 5 });
    });

    it("recupera una creación parcial por tenant y usuario sin duplicar", async () => {
      if (!idempotencia) return;
      const operacionId = randomUUID();
      const clavCreacion = `${orgId}:${randomUUID()}`;
      const detalle = {
        operacionId,
        etapa: "admitida",
        tenantId: "tenant-creacion",
        usuarioId: "usuario-creacion",
      };
      expect(
        await idempotencia.reservar(
          {
            organizacionId: orgId,
            alcance: "creacion-dataflow-test",
            clave: clavCreacion,
            hashSolicitud: "c".repeat(64),
          },
          new Date(Date.now() + 60_000),
          detalle,
        ),
      ).toBe("iniciada");
      expect(
        await idempotencia.actualizarCreacion?.(
          orgId,
          "creacion-dataflow-test",
          clavCreacion,
          operacionId,
          "admitida",
          "procesando",
          { ...detalle, etapa: "copia_enviada" },
        ),
      ).toBe(true);
      const pendiente = await idempotencia.buscarPendiente?.(
        orgId,
        "creacion-dataflow-test",
        "tenant-creacion",
        "usuario-creacion",
      );
      expect(pendiente?.respuesta).toMatchObject({
        operacionId,
        etapa: "copia_enviada",
      });
      expect(
        await idempotencia.actualizarCreacion?.(
          orgId,
          "creacion-dataflow-test",
          clavCreacion,
          operacionId,
          "admitida",
          "procesando",
          { ...detalle, etapa: "duplicada" },
        ),
      ).toBe(false);
    });

    it("solo una de dos reservas concurrentes gana y una respuesta tardía no pisa a la siguiente", async () => {
      if (!idempotencia) return;
      const a = {
        operacionId: randomUUID(),
        estado: "enviando",
        appId: "app-1",
      };
      const b = {
        operacionId: randomUUID(),
        estado: "enviando",
        appId: "app-1",
      };
      let listos = 0;
      const { promise: liberar, resolve: abrirBarrera } =
        Promise.withResolvers<void>();
      const enBarrera = async () => {
        listos += 1;
        if (listos === 2) abrirBarrera();
        await liberar;
      };
      const resultados = await Promise.all([
        (async () => {
          await enBarrera();
          return idempotencia.reservar(
            {
              organizacionId: orgId,
              alcance,
              clave,
              hashSolicitud: "a".repeat(64),
            },
            new Date(Date.now() + 60_000),
            a,
          );
        })(),
        (async () => {
          await enBarrera();
          return idempotencia.reservar(
            {
              organizacionId: orgId,
              alcance,
              clave,
              hashSolicitud: "b".repeat(64),
            },
            new Date(Date.now() + 60_000),
            b,
          );
        })(),
      ]);
      expect([...resultados].sort()).toEqual(["existente", "iniciada"]);

      const ganadora = resultados[0] === "iniciada" ? a : b;
      expect(
        await idempotencia.actualizarSiOperacion(
          orgId,
          alcance,
          clave,
          ganadora.operacionId,
          "completada",
          { ...ganadora, estado: "confirmado" },
        ),
      ).toBe(true);

      const c = {
        operacionId: randomUUID(),
        estado: "enviando",
        appId: "app-1",
      };
      expect(
        await idempotencia.reservar(
          {
            organizacionId: orgId,
            alcance,
            clave,
            hashSolicitud: "c".repeat(64),
          },
          new Date(Date.now() + 60_000),
          c,
        ),
      ).toBe("iniciada");

      expect(
        await idempotencia.actualizarSiOperacion(
          orgId,
          alcance,
          clave,
          ganadora.operacionId,
          "fallida",
          { ...ganadora, estado: "desconocido" },
        ),
      ).toBe(false);

      const actual = await idempotencia.obtener(orgId, alcance, clave);
      expect((actual?.respuesta as { operacionId?: string })?.operacionId).toBe(
        c.operacionId,
      );
    });
  },
);
