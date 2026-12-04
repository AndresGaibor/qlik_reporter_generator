import { describe, expect, it } from "bun:test";
import { Hono } from "hono";
import type { ContextoSesion } from "../../admin/aplicacion/servicio-admin.js";
import { ServicioDiagnostico } from "../aplicacion/servicio-diagnostico.js";
import { crearRutasDiagnostico } from "./rutas-diagnostico.js";

const admin: ContextoSesion = {
  esSuperadmin: false,
  usuarioId: "11111111-1111-4111-8111-111111111111",
  membresias: [
    { organizacionId: "org-1", organizacionNombre: "Uno", rol: "admin" },
  ],
};

function crearApp(contexto: ContextoSesion) {
  let scopeRecibido: unknown;
  const servicio = new ServicioDiagnostico({
    listarIncidentes: async (scope: unknown) => {
      scopeRecibido = scope;
      return { elementos: [], total: 0, pagina: 1, tamanoPagina: 25 };
    },
    obtenerScopeTenant: async () => ({ organizacionId: "org-2" }),
  } as never);
  const app = new Hono();
  app.route(
    "/",
    crearRutasDiagnostico(servicio, async () => contexto),
  );
  return { app, obtenerScope: () => scopeRecibido };
}

describe("rutas de diagnóstico", () => {
  it("limita la consulta a las organizaciones administradas", async () => {
    const { app, obtenerScope } = crearApp(admin);
    const respuesta = await app.request("/incidentes");
    expect(respuesta.status).toBe(200);
    expect(obtenerScope()).toEqual({
      organizacionIds: ["org-1"],
      incluirGlobales: false,
    });
  });

  it("deniega a un usuario sin rol administrador", async () => {
    const { app } = crearApp({
      esSuperadmin: false,
      usuarioId: "u-1",
      membresias: [
        { organizacionId: "org-1", organizacionNombre: "Uno", rol: "usuario" },
      ],
    });
    const respuesta = await app.request("/incidentes");
    expect(respuesta.status).toBe(403);
  });

  it("permite alcance global solo a superadmins", async () => {
    const { app, obtenerScope } = crearApp({
      esSuperadmin: true,
      membresias: [],
    });
    const respuesta = await app.request("/incidentes");
    expect(respuesta.status).toBe(200);
    expect(obtenerScope()).toEqual({
      organizacionIds: [],
      incluirGlobales: true,
      todas: true,
    });
  });

  it("rechaza filtros de tenant fuera del alcance autorizado", async () => {
    const { app } = crearApp(admin);
    const respuesta = await app.request(
      "/incidentes?tenantQlikId=22222222-2222-4222-8222-222222222222",
    );
    expect(respuesta.status).toBe(403);
  });

  it("valida los parámetros con Zod", async () => {
    const { app } = crearApp(admin);
    const respuesta = await app.request("/incidentes?pagina=0");
    expect(respuesta.status).toBe(400);
  });
});
