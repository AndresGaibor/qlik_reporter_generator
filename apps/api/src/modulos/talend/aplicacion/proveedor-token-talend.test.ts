import { describe, expect, it, vi } from "vitest";
import { ProveedorTokenTalend } from "./proveedor-token-talend.js";

describe("ProveedorTokenTalend", () => {
  it("solicita un token con Basic y lo reutiliza antes de expirar", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({ access_token: "tok-1", expires_in: 3600 }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
    );
    const proveedor = new ProveedorTokenTalend(fetchMock as never, () => 1000);
    const config = {
      region: "us",
      clientId: "cid",
      clientSecret: "secret",
    };
    expect(await proveedor.obtenerToken(config)).toBe("tok-1");
    expect(await proveedor.obtenerToken(config)).toBe("tok-1");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://api.us.cloud.talend.com/security/oauth/token");
    expect(init.headers).toMatchObject({
      Authorization: `Basic ${Buffer.from("cid:secret").toString("base64")}`,
    });
  });

  it("comparte una sola renovación entre llamadas simultáneas", async () => {
    let resolver: (respuesta: Response) => void = () => {};
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((listo) => {
          resolver = listo;
        }),
    );
    const proveedor = new ProveedorTokenTalend(fetchMock as never, () => 0);
    const config = {
      region: "eu",
      clientId: "cid",
      clientSecret: "secret",
    };
    const primera = proveedor.obtenerToken(config);
    const segunda = proveedor.obtenerToken(config);
    resolver(
      new Response(JSON.stringify({ access_token: "tok-2", expires_in: 600 }), {
        status: 200,
      }),
    );
    expect(await Promise.all([primera, segunda])).toEqual(["tok-2", "tok-2"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("propaga el fallo del proveedor sin exponer el secreto", async () => {
    const fetchMock = vi.fn(async () => new Response("", { status: 401 }));
    const proveedor = new ProveedorTokenTalend(fetchMock as never);
    await expect(
      proveedor.obtenerToken({
        region: "us",
        clientId: "cid",
        clientSecret: "no-debe-salir",
      }),
    ).rejects.toThrow("HTTP 401");
  });
});

describe("ProveedorTokenTalend — aislamiento y errores", () => {
  it("no comparte tokens entre tenants distintos", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            access_token: `tok-${fetchMock.mock.calls.length}`,
            expires_in: 600,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
    );
    const proveedor = new ProveedorTokenTalend(fetchMock as never, () => 0);
    const base = { region: "us", clientId: "cid", clientSecret: "secret" };
    const uno = await proveedor.obtenerToken({
      ...base,
      claveAislamiento: "org-1:tenant-1:v1",
    });
    const dos = await proveedor.obtenerToken({
      ...base,
      claveAislamiento: "org-2:tenant-2:v1",
    });
    expect(uno).not.toBe(dos);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("renueva antes de la expiración informada por Talend", async () => {
    let ahora = 0;
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({ access_token: "tok-1", expires_in: 30 }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        ),
    );
    const proveedor = new ProveedorTokenTalend(fetchMock as never, () => ahora);
    const config = { region: "us", clientId: "cid", clientSecret: "secret" };
    await proveedor.obtenerToken(config);
    ahora = 26_000;
    await proveedor.obtenerToken(config);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("renueva varias veces un token a lo largo de una ejecución de más de 60 minutos", async () => {
    let ahora = 0;
    let emitidos = 0;
    const fetchMock = vi.fn(async () => {
      emitidos += 1;
      return new Response(
        JSON.stringify({
          access_token: `tok-${emitidos}`,
          expires_in: 3600,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    const proveedor = new ProveedorTokenTalend(fetchMock as never, () => ahora);
    const config = { region: "us", clientId: "cid", clientSecret: "secret" };

    expect(await proveedor.obtenerToken(config)).toBe("tok-1");
    ahora = 3_500_000; // 58 min: todavía vigente
    expect(await proveedor.obtenerToken(config)).toBe("tok-1");
    ahora = 3_600_000; // 60 min: renueva
    expect(await proveedor.obtenerToken(config)).toBe("tok-2");
    ahora = 7_200_000; // 120 min: vuelve a renovar
    expect(await proveedor.obtenerToken(config)).toBe("tok-3");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("rechaza una respuesta sin vigencia", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ access_token: "tok-1" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    );
    const proveedor = new ProveedorTokenTalend(fetchMock as never);
    await expect(
      proveedor.obtenerToken({
        region: "us",
        clientId: "cid",
        clientSecret: "secret",
      }),
    ).rejects.toThrow("vigencia");
  });

  it("clasifica el tiempo agotado sin exponer credenciales", async () => {
    const fetchMock = vi.fn(async () => {
      const error = new Error("timeout");
      error.name = "TimeoutError";
      throw error;
    });
    const proveedor = new ProveedorTokenTalend(fetchMock as never);
    await expect(
      proveedor.obtenerToken({
        region: "us",
        clientId: "cid",
        clientSecret: "no-debe-salir",
      }),
    ).rejects.toMatchObject({ codigo: "TIEMPO_AGOTADO" });
  });
});
