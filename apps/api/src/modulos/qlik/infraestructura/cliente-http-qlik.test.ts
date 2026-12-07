import { type Mock, describe, expect, it, vi } from "bun:test";
import { ClienteHttpQlik } from "./cliente-http-qlik.js";
import { ErrorApiQlik } from "./error-api-qlik.js";

function respuestaJson(datos: unknown, estado = 200): Response {
  return new Response(JSON.stringify(datos), {
    status: estado,
    headers: { "content-type": "application/json" },
  });
}

type FetchMock = Mock<
  (input: string | URL | Request, init?: RequestInit) => Promise<Response>
>;

describe("ClienteHttpQlik", () => {
  it("extrae data en endpoints paginados", async () => {
    const fetchFn: FetchMock = vi.fn(async () =>
      respuestaJson({
        data: [{ id: "espacio-1", name: "Operaciones", type: "shared" }],
      }),
    );
    const cliente = new ClienteHttpQlik(
      "tenant.eu.qlikcloud.com",
      "token",
      fetchFn as unknown as typeof fetch,
    );

    const espacios = await cliente.listarEspacios({ limit: 100 });

    expect(espacios).toHaveLength(1);
    expect(espacios[0]?.name).toBe("Operaciones");
    const llamada = fetchFn.mock.calls[0] as unknown[];
    const url = new URL(String(llamada[0]));
    expect(url.pathname).toBe("/api/v1/spaces");
    expect(url.searchParams.get("limit")).toBe("100");
  });

  it("conserva el recurso directo al consultar por id", async () => {
    const fetchFn: FetchMock = vi.fn(async () =>
      respuestaJson({
        id: "usuario-1",
        name: "Andres",
        email: "a@example.com",
      }),
    );
    const cliente = new ClienteHttpQlik(
      "https://tenant.eu.qlikcloud.com",
      "token",
      fetchFn as unknown as typeof fetch,
    );

    const usuario = await cliente.obtenerUsuario("usuario-1", "name,email");

    expect(usuario.name).toBe("Andres");
    const llamada = fetchFn.mock.calls[0] as unknown[];
    const url = new URL(String(llamada[0]));
    expect(url.searchParams.get("fields")).toBe("name,email");
  });

  it("ejecuta una automatización con context api", async () => {
    const fetchFn: FetchMock = vi.fn(async () =>
      respuestaJson({ id: "ejecucion-1" }, 201),
    );
    const cliente = new ClienteHttpQlik(
      "tenant.eu.qlikcloud.com",
      "token",
      fetchFn as unknown as typeof fetch,
    );

    await expect(
      cliente.ejecutarAutomatizacion("automatizacion-1"),
    ).resolves.toEqual({
      runId: "ejecucion-1",
    });
    const llamada = fetchFn.mock.calls[0] as unknown[];
    const opciones = llamada[1] as RequestInit;
    expect(opciones.method).toBe("POST");
    expect(JSON.parse(String(opciones.body))).toEqual({ context: "api" });
  });

  it("detiene un run específico con el endpoint oficial de Qlik Automate", async () => {
    const fetchFn: FetchMock = vi.fn(
      async () => new Response(null, { status: 204 }),
    );
    const cliente = new ClienteHttpQlik(
      "tenant.eu.qlikcloud.com",
      "token",
      fetchFn as unknown as typeof fetch,
    );

    await cliente.detenerAutomatizacion("automatizacion-1", "run-1");

    const llamada = fetchFn.mock.calls[0] as unknown[];
    const url = new URL(String(llamada[0]));
    const opciones = llamada[1] as RequestInit;
    expect(url.pathname).toBe(
      "/api/workflows/automations/automatizacion-1/runs/run-1/actions/stop",
    );
    expect(opciones.method).toBe("POST");
  });

  it("solo lista Dataflows cuya descripcion contiene qlik generator", async () => {
    const fetchFn: FetchMock = vi.fn(async () =>
      respuestaJson({
        data: [
          {
            id: "incluido-1",
            resourceId: "flujo-1",
            name: "Ventas",
            creatorId: "user-creator-1",
            description: "Creado por QLIK GENERATOR para ventas",
            resourceSubType: "qix-df",
            resourceAttributes: {
              sourceSystemId: "QIX-DF_app-real-1",
            },
          },
          {
            id: "incluido-2",
            name: "Inventario",
            description: "Reporte de qlik generator",
            resourceSubType: "dataflow-prep",
          },
          {
            id: "incluido-3",
            name: "Ajustes",
            resourceAttributes: {
              usage: "DATAFLOW_PREP",
              description: "Reporte de qlik generator",
            },
          },
          {
            id: "excluido-sin-marcador",
            name: "Dataflow manual",
            description: "Creado manualmente",
            resourceSubType: "qix-df",
          },
          {
            id: "excluido-marcador-en-nombre",
            name: "Qlik Generator sin descripcion",
            description: "",
            resourceSubType: "qix-df",
          },
          {
            id: "excluido-no-dataflow",
            name: "Aplicacion",
            description: "qlik generator",
            resourceSubType: "qix-app",
          },
        ],
      }),
    );
    const cliente = new ClienteHttpQlik(
      "tenant.eu.qlikcloud.com",
      "token",
      fetchFn as unknown as typeof fetch,
    );

    const flujos = await cliente.listarFlujos();

    expect(flujos.map((flujo) => flujo.id)).toEqual([
      "flujo-1",
      "incluido-2",
      "incluido-3",
    ]);
    expect(flujos[0]?.appId).toBe("app-real-1");
    expect(flujos[0]?.creatorId).toBe("user-creator-1");
  });

  it("recorre todas las páginas de items para no perder reportes nuevos", async () => {
    const paginas = [
      {
        data: [
          {
            id: "flujo-viejo",
            name: "Ventas Diarias",
            description: "qlik generator",
            resourceSubType: "qix-df",
          },
        ],
        links: {
          next: {
            href: "https://tenant.eu.qlikcloud.com/api/v1/items?limit=100&next=cursor-1&resourceType=app",
          },
        },
      },
      {
        data: [
          {
            id: "flujo-nuevo",
            name: "Copia de Ajustes Rotativos Prueba 2",
            description: "qlik generator",
            resourceSubType: "qix-df",
          },
        ],
      },
    ];
    const fetchFn: FetchMock = vi.fn(async () =>
      respuestaJson(paginas.shift() ?? { data: [] }),
    );
    const cliente = new ClienteHttpQlik(
      "tenant.eu.qlikcloud.com",
      "token",
      fetchFn as unknown as typeof fetch,
    );

    const flujos = await cliente.listarFlujos();

    expect(flujos.map((flujo) => flujo.id)).toEqual([
      "flujo-viejo",
      "flujo-nuevo",
    ]);
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(new URL(String(fetchFn.mock.calls[1]?.[0])).search).toContain(
      "next=cursor-1",
    );
  });

  it("valida el script mediante el endpoint nativo de Qlik", async () => {
    const fetchFn: FetchMock = vi.fn(async () =>
      respuestaJson({
        Errors: [{ Msg: "Unexpected token", Tab: 2, Line: 7, Column: 3 }],
        Warnings: [{ Msg: "Deprecated function", Line: 4 }],
      }),
    );
    const cliente = new ClienteHttpQlik(
      "tenant.eu.qlikcloud.com",
      "token",
      fetchFn as unknown as typeof fetch,
    );

    const resultado = await cliente.validarScriptApp("LOAD [id];");

    expect(resultado.errores[0]).toMatchObject({
      mensaje: "Unexpected token",
      pestana: 2,
      linea: 7,
      columna: 3,
    });
    expect(resultado.advertencias[0]?.mensaje).toBe("Deprecated function");
    const llamada = fetchFn.mock.calls[0] as unknown[];
    expect(new URL(String(llamada[0])).pathname).toBe(
      "/api/v1/apps/validatescript",
    );
    const opciones = llamada[1] as RequestInit;
    expect(opciones.method).toBe("POST");
    expect(JSON.parse(String(opciones.body))).toEqual({ script: "LOAD [id];" });
  });

  it("copia y registra el Dataflow con la secuencia del frontend de Qlik", async () => {
    const fetchFn: FetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        respuestaJson(
          {
            details: {
              attributes: {
                id: "copia-1",
                name: "Copia ventas",
                description: "qlik generator",
                usage: "DATAFLOW_PREP",
                spaceId: "space-1",
                createdDate: "2026-08-18T22:14:35.870Z",
                owner: "usuario-1",
                custom: {},
              },
            },
          },
          201,
        ),
      )
      .mockResolvedValueOnce(respuestaJson({ id: "item-1" }, 201));
    const cliente = new ClienteHttpQlik(
      "tenant.eu.qlikcloud.com",
      "token",
      fetchFn as unknown as typeof fetch,
    );

    await cliente.copiarDataflow("app-real-1", "Copia ventas", {
      espacioId: "space-1",
      descripcion: "qlik generator",
    });

    const llamada = fetchFn.mock.calls[0] as unknown[];
    expect(new URL(String(llamada[0])).pathname).toBe(
      "/api/v1/dataflow-apps/app-real-1/actions/copy",
    );
    const opciones = llamada[1] as RequestInit;
    expect(opciones.headers).toMatchObject({
      "Content-Type": "application/json",
    });
    expect(JSON.parse(String(opciones.body))).toEqual({
      name: "Copia ventas",
      usage: "DATAFLOW_PREP",
      spaceId: "space-1",
    });
    const registro = fetchFn.mock.calls[1] as unknown[];
    expect(new URL(String(registro[0])).pathname).toBe("/api/v1/items");
    expect(JSON.parse(String((registro[1] as RequestInit).body))).toMatchObject(
      {
        name: "Copia ventas",
        resourceId: "copia-1",
        resourceType: "app",
        description: "qlik generator",
        spaceId: "space-1",
        resourceCustomAttributes: {},
      },
    );
  });

  it("conserva la copia cuando falla el registro del catálogo", async () => {
    const fetchFn: FetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        respuestaJson(
          {
            details: {
              attributes: {
                id: "copia-1",
                name: "Copia ventas",
                usage: "DATAFLOW_PREP",
                spaceId: "space-1",
                custom: {},
              },
            },
          },
          201,
        ),
      )
      .mockResolvedValueOnce(respuestaJson({ error: "fallo" }, 500));
    const cliente = new ClienteHttpQlik(
      "tenant.eu.qlikcloud.com",
      "token",
      fetchFn as unknown as typeof fetch,
    );

    await expect(
      cliente.copiarDataflow("app-1", "Copia ventas", {
        espacioId: "space-1",
      }),
    ).resolves.toMatchObject({
      id: "copia-1",
      espacioId: "space-1",
      registroPendiente: true,
    });
  });

  it("consulta Items con spaceId=personal", async () => {
    const fetchFn: FetchMock = vi.fn(async () =>
      respuestaJson({ data: [{ id: "item-1", resourceId: "app-1" }] }),
    );
    const cliente = new ClienteHttpQlik(
      "tenant.eu.qlikcloud.com",
      "token",
      fetchFn as unknown as typeof fetch,
    );

    await cliente.listarItems({
      resourceId: "app-1",
      resourceType: "app",
      spaceId: "personal",
      limit: 1,
    });

    const url = new URL(String((fetchFn.mock.calls[0] as unknown[])[0]));
    expect(url.pathname).toBe("/api/v1/items");
    expect(url.searchParams.get("spaceId")).toBe("personal");
    expect(url.searchParams.get("resourceType")).toBe("app");
  });

  it("propaga estado, cuerpo y trace id de Qlik", async () => {
    const fetchFn: FetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            traceId: "traza-qlik",
            errors: [{ title: "Forbidden" }],
          }),
          {
            status: 403,
            statusText: "Forbidden",
            headers: { "content-type": "application/json" },
          },
        ),
    );
    const cliente = new ClienteHttpQlik(
      "tenant.eu.qlikcloud.com",
      "token",
      fetchFn as unknown as typeof fetch,
    );

    const error = await cliente
      .listarAutomatizaciones()
      .catch((causa) => causa);

    expect(error).toBeInstanceOf(ErrorApiQlik);
    expect(error.estadoHttp).toBe(403);
    expect(error.trazaId).toBe("traza-qlik");
    expect(JSON.stringify(error.cuerpo)).toContain("Forbidden");
  });

  it("rechaza hosts no HTTPS", () => {
    expect(
      () => new ClienteHttpQlik("http://tenant.example.com", "token"),
    ).toThrow("HTTPS");
  });
});

describe("ClienteHttpQlik · espacios", () => {
  it("sigue la paginación de espacios", async () => {
    const fetchFn: FetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        respuestaJson({
          data: [{ id: "space-1", name: "Uno", type: "shared" }],
          links: {
            next: {
              href: "https://tenant.eu.qlikcloud.com/api/v1/spaces?next=cursor-2",
            },
          },
        }),
      )
      .mockResolvedValueOnce(
        respuestaJson({
          data: [{ id: "space-2", name: "Dos", type: "shared" }],
        }),
      );
    const cliente = new ClienteHttpQlik(
      "tenant.eu.qlikcloud.com",
      "token",
      fetchFn as unknown as typeof fetch,
    );
    const espacios = await cliente.listarEspacios({ limit: 1 });
    expect(espacios.map((espacio) => espacio.id)).toEqual([
      "space-1",
      "space-2",
    ]);
    expect(
      new URL(String((fetchFn.mock.calls[1] as unknown[])[0])).pathname,
    ).toBe("/api/v1/spaces");
  });

  it("mueve Dataflows con los endpoints oficiales de Apps", async () => {
    const fetchFn: FetchMock = vi.fn(async () => respuestaJson({}, 200));
    const cliente = new ClienteHttpQlik(
      "tenant.eu.qlikcloud.com",
      "token",
      fetchFn as unknown as typeof fetch,
    );
    await cliente.moverDataflow("app-1", "space-2");
    await cliente.moverDataflow("app-1");
    const primera = fetchFn.mock.calls[0] as unknown[];
    const segunda = fetchFn.mock.calls[1] as unknown[];
    expect(new URL(String(primera[0])).pathname).toBe(
      "/api/v1/apps/app-1/space",
    );
    expect((primera[1] as RequestInit).method).toBe("PUT");
    expect(JSON.parse(String((primera[1] as RequestInit).body))).toEqual({
      spaceId: "space-2",
    });
    expect(new URL(String(segunda[0])).pathname).toBe(
      "/api/v1/apps/app-1/space",
    );
    expect((segunda[1] as RequestInit).method).toBe("DELETE");
  });
});
