import { describe, expect, it } from "bun:test";
import { esquemaEntornoLogin } from "@qlik/contratos/autenticacion";
import { Hono } from "hono";
import { z } from "zod";
import type { ServicioAutenticacionQlik } from "../aplicacion/servicio-autenticacion.js";
import { ErrorOAuthQlik } from "../dominio/error-oauth-qlik.js";
import { crearRutasAutenticacionQlik } from "./rutas.js";

const esquemaRespuestaEntornos = z.object({
  exito: z.literal(true),
  datos: z.object({
    entornos: z.array(esquemaEntornoLogin),
    predeterminadoId: z.string().nullable(),
  }),
});

describe("rutas OAuth Qlik", () => {
  it("redirige un callback con state inválido a la UI en vez de dejar JSON crudo", async () => {
    const servicio = {} as unknown as ServicioAutenticacionQlik;
    const app = new Hono();
    app.route(
      "/api/auth/qlik",
      crearRutasAutenticacionQlik(servicio, {
        frontendUrl: "https://app.example.com",
        produccion: true,
      }),
    );

    const callback = await app.request(
      "/api/auth/qlik/callback?code=codigo-1&state=estado-ajeno",
      { headers: { Accept: "text/html" } },
    );

    expect(callback.status).toBe(302);
    expect(callback.headers.get("location")).toBe(
      "https://app.example.com/login?oauth_error=oauth_state_invalid",
    );
  });

  it("conserva una ruta de retorno segura cuando el callback falla", async () => {
    const servicio = {} as unknown as ServicioAutenticacionQlik;
    const app = new Hono();
    app.route(
      "/api/auth/qlik",
      crearRutasAutenticacionQlik(servicio, {
        frontendUrl: "https://app.example.com",
        produccion: true,
      }),
    );

    const callback = await app.request(
      "/api/auth/qlik/callback?code=codigo-1&state=estado-ajeno",
      {
        headers: {
          Accept: "text/html",
          Cookie: "oauth_retorno=%2Fconfiguracion%23oauth",
        },
      },
    );

    expect(callback.status).toBe(302);
    expect(callback.headers.get("location")).toBe(
      "https://app.example.com/configuracion?oauth_error=oauth_state_invalid#oauth",
    );
  });

  it("conserva configuración OAuth y retorno entre inicio y callback", async () => {
    let completarRecibido: Record<string, unknown> | undefined;
    const servicio = {
      iniciar: async () => ({
        tenantQlikId: "tenant-1",
        configuracionOauthId: "oauth-1",
        origenOAuth: "tenant",
        estado: "estado-1",
        verificador: "verificador-1",
        url: "https://empresa.qlikcloud.com/oauth/authorize",
      }),
      completar: async (entrada: Record<string, unknown>) => {
        completarRecibido = entrada;
        return { tokenSesion: "sesion-1" };
      },
      consultarSesion: async () => null,
    } as unknown as ServicioAutenticacionQlik;
    const app = new Hono();
    app.route(
      "/api/auth/qlik",
      crearRutasAutenticacionQlik(servicio, {
        frontendUrl: "http://localhost:5173",
        produccion: false,
      }),
    );
    const inicio = await app.request(
      "/api/auth/qlik/iniciar?host=empresa.qlikcloud.com&format=json&retorno=/admin/tenants/org-1",
    );
    expect(inicio.status).toBe(200);
    const cookies = inicio.headers.get("set-cookie") ?? "";
    expect(cookies).toContain("oauth_configuracion_id=oauth-1");
    expect(cookies).toContain("oauth_retorno=%2Fadmin%2Ftenants%2Forg-1");

    const callback = await app.request(
      "/api/auth/qlik/callback?code=codigo-1&state=estado-1",
      {
        headers: {
          Cookie: [
            "oauth_estado=estado-1",
            "oauth_verifier=verificador-1",
            "oauth_tenant_qlik=tenant-1",
            "oauth_configuracion_id=oauth-1",
            "oauth_retorno=%2Fadmin%2Ftenants%2Forg-1",
          ].join("; "),
        },
      },
    );

    expect(callback.status).toBe(302);
    expect(callback.headers.get("location")).toBe(
      "http://localhost:5173/admin/tenants/org-1?oauth_verificado=1",
    );
    expect(completarRecibido?.configuracionOauthId).toBe("oauth-1");
  });

  it("informa y registra un error de scopes al obtener la identidad", async () => {
    const errores: Array<Record<string, unknown> | undefined> = [];
    const servicio = {
      completar: async () => {
        throw new ErrorOAuthQlik("identidad", 401, "Missing user_default");
      },
    } as unknown as ServicioAutenticacionQlik;
    const app = new Hono();
    app.route(
      "/api/auth/qlik",
      crearRutasAutenticacionQlik(servicio, {
        frontendUrl: "http://localhost:5173",
        produccion: false,
        registrador: {
          info: () => undefined,
          advertencia: () => undefined,
          error: (_evento, datos) => errores.push(datos),
        },
      }),
    );

    const callback = await app.request(
      "/api/auth/qlik/callback?code=codigo-1&state=estado-1",
      {
        headers: {
          Cookie: [
            "oauth_estado=estado-1",
            "oauth_verifier=verificador-1",
            "oauth_tenant_qlik=tenant-1",
          ].join("; "),
        },
      },
    );

    expect(callback.status).toBe(302);
    expect(callback.headers.get("location")).toBe(
      "http://localhost:5173/login?oauth_error=oauth_identity_scope_error",
    );
    expect(errores).toEqual([
      expect.objectContaining({ etapa: "identidad", estadoQlik: 401 }),
    ]);
  });

  it("distingue una identidad no expuesta (404) de un fallo temporal", async () => {
    const casos = [
      { estado: 404, esperado: "oauth_identity_not_found" },
      { estado: 429, esperado: "oauth_provider_unavailable" },
      { estado: 503, esperado: "oauth_provider_unavailable" },
    ];

    for (const caso of casos) {
      const servicio = {
        completar: async () => {
          throw new ErrorOAuthQlik("identidad", caso.estado);
        },
      } as unknown as ServicioAutenticacionQlik;
      const app = new Hono();
      app.route(
        "/api/auth/qlik",
        crearRutasAutenticacionQlik(servicio, {
          frontendUrl: "https://app.example.com",
          produccion: true,
        }),
      );

      const callback = await app.request(
        "/api/auth/qlik/callback?code=codigo-1&state=estado-1",
        {
          headers: {
            Cookie: [
              "oauth_estado=estado-1",
              "oauth_verifier=verificador-1",
              "oauth_tenant_qlik=tenant-1",
            ].join("; "),
          },
        },
      );

      expect(callback.headers.get("location")).toBe(
        `https://app.example.com/login?oauth_error=${caso.esperado}`,
      );
    }
  });

  it("trata un timeout de Qlik como proveedor no disponible", async () => {
    const servicio = {
      completar: async () => {
        throw new ErrorOAuthQlik("identidad", 0, "timeout", "timeout");
      },
    } as unknown as ServicioAutenticacionQlik;
    const app = new Hono();
    app.route(
      "/api/auth/qlik",
      crearRutasAutenticacionQlik(servicio, {
        frontendUrl: "https://app.example.com",
        produccion: true,
      }),
    );

    const callback = await app.request(
      "/api/auth/qlik/callback?code=codigo-1&state=estado-1",
      {
        headers: {
          Cookie: [
            "oauth_estado=estado-1",
            "oauth_verifier=verificador-1",
            "oauth_tenant_qlik=tenant-1",
          ].join("; "),
        },
      },
    );

    expect(callback.headers.get("location")).toBe(
      "https://app.example.com/login?oauth_error=oauth_provider_unavailable",
    );
  });

  it("lista entornos registrados sin exponer hosts y marca el predeterminado", async () => {
    const servicio = {
      listarEntornosLogin: async () => [
        {
          id: "tenant-1",
          nombre: "Producción",
          organizacionNombre: "Corporación Favorita",
          esPrincipal: true,
        },
      ],
      iniciarPredeterminado: async () => ({
        tenantQlikId: "tenant-1",
        origenOAuth: "tenant",
        estado: "estado-1",
        verificador: "verificador-1",
        url: "https://empresa.qlikcloud.com/oauth/authorize",
      }),
      obtenerEntornoPredeterminadoId: async () => "tenant-1",
    } as unknown as ServicioAutenticacionQlik;
    const app = new Hono();
    app.route(
      "/api/auth/qlik",
      crearRutasAutenticacionQlik(servicio, {
        frontendUrl: "https://app.example.com",
        produccion: true,
      }),
    );

    const respuesta = await app.request("/api/auth/qlik/entornos");
    const cuerpo = esquemaRespuestaEntornos.parse(await respuesta.json());

    expect(respuesta.status).toBe(200);
    expect(cuerpo.datos.predeterminadoId).toBe("tenant-1");
    expect(cuerpo.datos.entornos).toEqual([
      {
        id: "tenant-1",
        nombre: "Producción",
        organizacionNombre: "Corporación Favorita",
        esPrincipal: true,
      },
    ]);
    expect(JSON.stringify(cuerpo)).not.toContain("qlikcloud.com");
  });

  it("inicia el entorno recordado por id y conserva el retorno", async () => {
    const entornosUsados: string[] = [];
    const servicio = {
      iniciarPorEntorno: async (id: string) => {
        entornosUsados.push(id);
        return {
          tenantQlikId: "tenant-1",
          origenOAuth: "tenant",
          estado: "estado-1",
          verificador: "verificador-1",
          url: "https://empresa.qlikcloud.com/oauth/authorize",
        };
      },
    } as unknown as ServicioAutenticacionQlik;
    const app = new Hono();
    app.route(
      "/api/auth/qlik",
      crearRutasAutenticacionQlik(servicio, {
        frontendUrl: "https://app.example.com",
        produccion: true,
      }),
    );

    const inicio = await app.request(
      "/api/auth/qlik/iniciar?entorno=tenant-1&format=json&retorno=/reportes/reporte-1",
    );

    expect(inicio.status).toBe(200);
    expect(entornosUsados).toEqual(["tenant-1"]);
    expect(inicio.headers.get("set-cookie")).toContain(
      "oauth_retorno=%2Freportes%2Freporte-1",
    );
  });

  it("usa el entorno predeterminado cuando el navegador no envía host", async () => {
    let predeterminados = 0;
    const servicio = {
      iniciarPredeterminado: async () => {
        predeterminados += 1;
        return {
          tenantQlikId: "tenant-1",
          origenOAuth: "tenant",
          estado: "estado-1",
          verificador: "verificador-1",
          url: "https://empresa.qlikcloud.com/oauth/authorize",
        };
      },
    } as unknown as ServicioAutenticacionQlik;
    const app = new Hono();
    app.route(
      "/api/auth/qlik",
      crearRutasAutenticacionQlik(servicio, {
        frontendUrl: "https://app.example.com",
        produccion: true,
      }),
    );

    const inicio = await app.request("/api/auth/qlik/iniciar?format=json");

    expect(inicio.status).toBe(200);
    expect(predeterminados).toBe(1);
  });

  it("revoca la sesión local y entrega el tenant validado a la pantalla de cierre", async () => {
    let consultado = "";
    let revocado = "";
    let tenantConsultado = "";
    const servicio = {
      consultarSesion: async (token: string) => {
        consultado = token;
        return { tenantActivoId: "tenant-1" };
      },
      cerrarSesion: async (token: string) => {
        revocado = token;
      },
      obtenerEntornoCierre: async (tenantQlikId: string) => {
        tenantConsultado = tenantQlikId;
        return {
          host: "empresa.qlikcloud.com",
          nombre: "Producción",
          organizacionNombre: "Corporación Favorita",
        };
      },
    } as unknown as ServicioAutenticacionQlik;
    const app = new Hono();
    app.route(
      "/api/auth/qlik",
      crearRutasAutenticacionQlik(servicio, {
        frontendUrl: "https://app.example.com",
        produccion: true,
      }),
    );

    const respuesta = await app.request("/api/auth/qlik/cerrar-sesion", {
      method: "POST",
      headers: { Cookie: "sesion_usuario=token-1" },
    });
    const cuerpo = await respuesta.json();

    expect(respuesta.status).toBe(200);
    expect(cuerpo.datos).toEqual({ cerrada: true });
    expect(consultado).toBe("token-1");
    expect(revocado).toBe("token-1");
    expect(respuesta.headers.get("set-cookie")).toContain("sesion_usuario=;");
    expect(respuesta.headers.get("set-cookie")).toContain(
      "oauth_cierre_tenant=tenant-1",
    );
    expect(respuesta.headers.get("set-cookie")).toContain("oauth_estado=;");
    expect(respuesta.headers.get("set-cookie")).toContain("oauth_verifier=;");
    expect(respuesta.headers.get("set-cookie")).toContain(
      "oauth_tenant_qlik=;",
    );

    const cierre = await app.request("/api/auth/qlik/cierre-sesion", {
      headers: { Cookie: "oauth_cierre_tenant=tenant-1" },
    });
    const cuerpoCierre = await cierre.json();

    expect(tenantConsultado).toBe("tenant-1");
    expect(cuerpoCierre.datos.tenant).toEqual({
      host: "empresa.qlikcloud.com",
      nombre: "Producción",
      organizacionNombre: "Corporación Favorita",
    });
  });

  it("no usa /login como destino de retorno", async () => {
    const app = new Hono();
    app.route(
      "/api/auth/qlik",
      crearRutasAutenticacionQlik({} as ServicioAutenticacionQlik, {
        frontendUrl: "https://app.example.com",
        produccion: true,
      }),
    );

    const callback = await app.request(
      "/api/auth/qlik/callback?code=codigo-1&state=estado-ajeno",
      {
        headers: {
          Accept: "text/html",
          Cookie: "oauth_retorno=%2Flogin%3Fmotivo%3Dsesion",
        },
      },
    );

    expect(callback.headers.get("location")).toBe(
      "https://app.example.com/login?oauth_error=oauth_state_invalid",
    );
  });
});
