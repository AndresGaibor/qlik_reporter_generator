import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "./conexion.js";
import * as esquema from "./esquema.js";
import { IdempotenciaPostgres } from "./idempotencia-postgres.js";

const saltar = !process.env.TEST_DATABASE_URL || !process.env.DATABASE_URL;
const orgId = randomUUID();

describe.skipIf(saltar)(
  "reserva durable de espacios con PostgreSQL real",
  () => {
    const idempotencia = new IdempotenciaPostgres();
    const alcance = `test:${orgId}`;
    const clave = randomUUID();

    beforeAll(async () => {
      await db.insert(esquema.organizaciones).values({
        id: orgId,
        nombre: "Org reserva espacios",
      });
    });

    afterAll(async () => {
      await db
        .delete(esquema.solicitudesIdempotentes)
        .where(eq(esquema.solicitudesIdempotentes.organizacionId, orgId));
      await db
        .delete(esquema.organizaciones)
        .where(eq(esquema.organizaciones.id, orgId));
    });

    it("solo una de dos reservas concurrentes gana y una respuesta tardía no pisa a la siguiente", async () => {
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
      const resultados = await Promise.all([
        idempotencia.reservar(
          {
            organizacionId: orgId,
            alcance,
            clave,
            hashSolicitud: "a".repeat(64),
          },
          new Date(Date.now() + 60_000),
          a,
        ),
        idempotencia.reservar(
          {
            organizacionId: orgId,
            alcance,
            clave,
            hashSolicitud: "b".repeat(64),
          },
          new Date(Date.now() + 60_000),
          b,
        ),
      ]);
      expect(resultados.sort()).toEqual(["existente", "iniciada"]);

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
