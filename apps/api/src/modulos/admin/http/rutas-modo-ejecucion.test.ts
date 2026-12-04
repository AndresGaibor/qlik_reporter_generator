import { describe, expect, it } from "bun:test";
import { Hono } from "hono";
import type { RepositorioAdministracion } from "../aplicacion/puertos/repositorio-administracion.js";
import { crearRutasConfiguracionTenant } from "./rutas-configuracion-tenant.js";

const tenant = {
  id: "tenant-q1",
  organizacionId: "org-1",
  tenantIdQlik: "qlik-1",
  host: "tenant.us.qlikcloud.com",
  nombre: "Tenant",
  estado: "activo" as const,
  esPrincipal: true,
  modoEjecucion: "qlik_automate" as const,
  creadoEn: new Date("2026-01-01T00:00:00Z"),
};

function crearApp(modo: string) {
  let guardado: string | null = null;
  const repositorio = {
    configurarModoEjecucion: async (
      _organizacionId: string,
      _tenantQlikId: string,
      siguiente: string,
    ) => {
      guardado = siguiente;
      return { ...tenant, modoEjecucion: siguiente };
    },
  } as unknown as RepositorioAdministracion;
  const app = new Hono();
  app.route(
    "/api/admin",
    crearRutasConfiguracionTenant({
      repositorio,
      resolverContexto: async () => ({
        esSuperadmin: true,
        usuarioId: "u1",
        membresias: [
          { organizacionId: "org-1", organizacionNombre: "Org", rol: "admin" },
        ],
      }),
      resolverQlik: async () => ({}) as never,
    }),
  );
  return {
    request: () =>
      app.request(
        "/api/admin/organizaciones/org-1/tenants-qlik/tenant-q1/modo-ejecucion",
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ modo }),
        },
      ),
    guardado: () => guardado,
  };
}

describe("modo de ejecución del tenant", () => {
  it("conserva Qlik Automate como modo predeterminado", async () => {
    const app = crearApp("qlik_automate");
    const respuesta = await app.request();
    expect(respuesta.status).toBe(200);
    expect(app.guardado()).toBe("qlik_automate");
  });

  it("no activa Talend API sin validación funcional", async () => {
    const app = crearApp("talend_api");
    const respuesta = await app.request();
    expect(respuesta.status).toBe(422);
    expect(app.guardado()).toBeNull();
  });
});
