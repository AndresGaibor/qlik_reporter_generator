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
