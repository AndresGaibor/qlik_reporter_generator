/// <reference types="vitest" />
/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from "vitest";
import { ClienteApi, ErrorClienteApi } from "./cliente";

const fetchOriginal = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = fetchOriginal;
  vi.restoreAllMocks();
});

describe("ClienteApi", () => {
  it("desenvuelve el contrato exitoso y agrega parámetros", async () => {
    globalThis.fetch = vi.fn(
      async () =>
        new Response(JSON.stringify({ exito: true, datos: [{ id: "1" }] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    ) as unknown as typeof fetch;

    const cliente = new ClienteApi("/api");
    const datos = await cliente.get<Array<{ id: string }>>("/prueba", {
      parametros: { pagina: 1, activo: true },
    });

    expect(datos).toEqual([{ id: "1" }]);
    const url = String(
      (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0]?.[0],
    );
    expect(url).toContain("pagina=1");
    expect(url).toContain("activo=true");
  });

  it("convierte el contrato de error en ErrorClienteApi", async () => {
    globalThis.fetch = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            exito: false,
            error: { codigo: "VALIDACION", mensaje: "Solicitud inválida" },
          }),
          { status: 400, headers: { "content-type": "application/json" } },
        ),
    ) as unknown as typeof fetch;

    const cliente = new ClienteApi("/api");
    const error = await cliente.get("/prueba").catch((causa) => causa);

    expect(error).toBeInstanceOf(ErrorClienteApi);
    if (!(error instanceof ErrorClienteApi)) {
      throw new Error("Se esperaba ErrorClienteApi");
    }
    expect(error.estado).toBe(400);
    expect(error.codigo).toBe("VALIDACION");
    expect(error.message).toBe("Solicitud inválida");
  });

  it("conserva un mensaje corto del proveedor en vez de reemplazarlo", async () => {
    globalThis.fetch = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            exito: false,
            error: { codigo: "PROVEEDOR", mensaje: "timeout" },
          }),
          { status: 400, headers: { "content-type": "application/json" } },
        ),
    ) as unknown as typeof fetch;

    const cliente = new ClienteApi("/api");
    const error = await cliente.get("/prueba").catch((causa) => causa);

    expect(error).toBeInstanceOf(ErrorClienteApi);
    expect((error as Error).message).toBe("timeout");
  });

  it("envía JSON e Idempotency-Key", async () => {
    globalThis.fetch = vi.fn(
      async () =>
        new Response(JSON.stringify({ exito: true, datos: { id: "nueva" } }), {
          status: 201,
          headers: { "content-type": "application/json" },
        }),
    ) as unknown as typeof fetch;

    const cliente = new ClienteApi("/api");
    await cliente.post(
      "/prueba",
      { nombre: "Nueva" },
      {
        headers: { "Idempotency-Key": "clave-12345678" },
      },
    );

    const opciones = (globalThis.fetch as ReturnType<typeof vi.fn>).mock
      .calls[0]?.[1] as RequestInit;
    expect(opciones.method).toBe("POST");
    expect(opciones.headers).toMatchObject({
      "Content-Type": "application/json",
      "Idempotency-Key": "clave-12345678",
    });
    expect(JSON.parse(String(opciones.body))).toEqual({ nombre: "Nueva" });
  });
});

it("usa el mensaje público marcado por el servidor en una respuesta 5xx", async () => {
  globalThis.fetch = vi.fn(
    async () =>
      new Response(
        JSON.stringify({
          exito: false,
          error: {
            codigo: "SETUP_ERROR",
            mensaje: "No se pudo completar la configuración inicial",
            mensajePublico: true,
            referencia: "INC-1234",
          },
        }),
        { status: 500, headers: { "content-type": "application/json" } },
      ),
  ) as unknown as typeof fetch;

  const cliente = new ClienteApi("/api");
  const error = await cliente.get("/prueba").catch((causa) => causa);

  expect((error as Error).message).toBe(
    "No se pudo completar la configuración inicial",
  );
  expect((error as ErrorClienteApi).referencia).toBe("INC-1234");
});

it("descarta mensaje y detalles internos de una respuesta 5xx", async () => {
  globalThis.fetch = vi.fn(
    async () =>
      new Response(
        JSON.stringify({
          exito: false,
          error: {
            codigo: "INTERNO",
            mensaje: "Cookie: a=1 password=hunter2 SELECT * FROM t",
            detalles: { sql: "SELECT * FROM t" },
            trazaId: "trace-2026-0042",
          },
        }),
        { status: 500, headers: { "content-type": "application/json" } },
      ),
  ) as unknown as typeof fetch;

  const cliente = new ClienteApi("/api");
  const error = await cliente.get("/prueba").catch((causa) => causa);

  expect(error).toBeInstanceOf(ErrorClienteApi);
  if (!(error instanceof ErrorClienteApi)) {
    throw new Error("Se esperaba ErrorClienteApi");
  }
  expect(error.message).toBe(
    "El servidor tuvo un problema. Por favor intenta más tarde.",
  );
  expect(error.detalles).toBeUndefined();
  expect(error.referencia).toBe("trace-2026-0042");
  expect(JSON.stringify(error)).not.toContain("hunter2");
});
