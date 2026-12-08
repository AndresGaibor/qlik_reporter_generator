import { describe, expect, it, vi } from "bun:test";
import { ErrorOAuthQlik } from "../dominio/error-oauth-qlik.js";
import { ClienteOAuthQlik } from "./cliente-oauth-qlik.js";

describe("ClienteOAuthQlik", () => {
  it("genera autorización PKCE con scopes configurables", () => {
    const cliente = new ClienteOAuthQlik(
      "cliente",
      "secreto",
      "https://app.example.com/api/auth/qlik/callback",
      "tenant.eu.qlikcloud.com",
      "user_default automations spaces:read",
    );

    const url = new URL(cliente.obtenerUrlAutorizacion("estado", "desafio"));
    expect(url.pathname).toBe("/oauth/authorize");
    expect(url.searchParams.get("state")).toBe("estado");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("scope")).toBe(
      "user_default automations spaces:read",
    );
  });

  it("envía login_hint codificado sin alterar PKCE ni state", () => {
    const cliente = new ClienteOAuthQlik(
      "cliente",
      "secreto",
      "https://app.example.com/api/auth/qlik/callback",
      "tenant.eu.qlikcloud.com",
      "user_default offline_access",
    );

    const url = new URL(
      cliente.obtenerUrlAutorizacion(
        "estado",
        "desafio",
        "Usuario+Prueba@empresa.com",
      ),
    );

    expect(url.searchParams.get("login_hint")).toBe(
      "Usuario+Prueba@empresa.com",
    );
    expect(url.searchParams.get("state")).toBe("estado");
    expect(url.searchParams.get("code_challenge")).toBe("desafio");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("scope")).toBe("user_default offline_access");
    expect(url.search).toContain("login_hint=Usuario%2BPrueba%40empresa.com");
  });

  it("renueva el token con refresh_token y conserva el nuevo refresco", async () => {
    let cuerpo: URLSearchParams | undefined;
    const cliente = new ClienteOAuthQlik(
      "cliente",
      "secreto",
      "https://app.example.com/api/auth/qlik/callback",
      "tenant.eu.qlikcloud.com",
      undefined,
      (async (_entrada: RequestInfo | URL, init?: RequestInit) => {
        cuerpo = init?.body as URLSearchParams;
        return new Response(
          JSON.stringify({
            access_token: "acceso-nuevo",
            refresh_token: "refresco-nuevo",
            expires_in: 3600,
            scope: "user_default",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }) as unknown as typeof fetch,
    );

    const tokens = await cliente.renovarToken("refresco-viejo");

    expect(cuerpo?.get("grant_type")).toBe("refresh_token");
    expect(cuerpo?.get("refresh_token")).toBe("refresco-viejo");
    expect(cuerpo?.get("client_id")).toBe("cliente");
    expect(tokens.tokenAcceso).toBe("acceso-nuevo");
    expect(tokens.tokenRefresco).toBe("refresco-nuevo");
  });

  it("conserva la etapa cuando fetch falla por tiempo de espera", async () => {
    const cliente = new ClienteOAuthQlik(
      "cliente",
      "secreto",
      "https://app.example.com/api/auth/qlik/callback",
      "tenant.eu.qlikcloud.com",
      undefined,
      (async () => {
        const error = new Error("The operation timed out.");
        error.name = "TimeoutError";
        throw error;
      }) as unknown as typeof fetch,
    );

    await expect(cliente.obtenerUsuario("token")).rejects.toMatchObject({
      etapa: "identidad",
      estadoHttp: 0,
      codigo: "timeout",
    });
  });

  it("clasifica una respuesta de token sin access_token como inválida", async () => {
    const cliente = new ClienteOAuthQlik(
      "cliente",
      "secreto",
      "https://app.example.com/api/auth/qlik/callback",
      "tenant.eu.qlikcloud.com",
      undefined,
      (async () =>
        new Response("{}", { status: 200 })) as unknown as typeof fetch,
    );

    const intercambio = cliente.intercambiarCodigo("codigo", "verificador");
    await expect(intercambio).rejects.toBeInstanceOf(ErrorOAuthQlik);
    await expect(
      cliente.intercambiarCodigo("codigo", "verificador"),
    ).rejects.toMatchObject({ etapa: "token", codigo: "respuesta_invalida" });
  });

  it("mapea la respuesta OAuth snake_case al dominio", async () => {
    const fetchFn = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            access_token: "acceso",
            refresh_token: "refresco",
            expires_in: 3600,
            scope: "automations spaces:read",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
    );
    const cliente = new ClienteOAuthQlik(
      "cliente",
      "secreto",
      "https://app.example.com/api/auth/qlik/callback",
      "tenant.eu.qlikcloud.com",
      undefined,
      fetchFn as unknown as typeof fetch,
    );

    const tokens = await cliente.intercambiarCodigo("codigo", "verificador");

    expect(tokens).toEqual({
      tokenAcceso: "acceso",
      tokenRefresco: "refresco",
      expiraEnSegundos: 3600,
      scopes: ["automations", "spaces:read"],
    });
  });

  it("limita el tiempo de las llamadas a OAuth", async () => {
    let senal: AbortSignal | undefined;
    const cliente = new ClienteOAuthQlik(
      "cliente",
      "secreto",
      "https://app.example.com/api/auth/qlik/callback",
      "tenant.eu.qlikcloud.com",
      undefined,
      (async (_entrada, init) => {
        senal = init?.signal as AbortSignal;
        return new Response(
          JSON.stringify({ access_token: "acceso", expires_in: 3600 }),
          { status: 200 },
        );
      }) as typeof fetch,
      1_000,
    );

    await cliente.intercambiarCodigo("codigo", "verificador");

    expect(senal).toBeInstanceOf(AbortSignal);
  });

  it("no asume como concedidos los scopes cuando Qlik no los informa", async () => {
    const cliente = new ClienteOAuthQlik(
      "cliente",
      "secreto",
      "https://app.example.com/api/auth/qlik/callback",
      "tenant.eu.qlikcloud.com",
      "user_default identity.subject:read",
      (async () =>
        new Response(
          JSON.stringify({ access_token: "acceso", expires_in: 3600 }),
          { status: 200 },
        )) as unknown as typeof fetch,
    );

    const tokens = await cliente.intercambiarCodigo("codigo", "verificador");

    expect(tokens.scopes).toEqual([]);
  });
});
