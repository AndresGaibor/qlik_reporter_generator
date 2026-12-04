import { describe, expect, it } from "bun:test";
import { Hono } from "hono";
import { crearMiddlewareOrigenCsrf } from "./origen-csrf.js";

const db = {
  query: { appConfig: { findFirst: async () => null } },
} as never;

function app() {
  return new Hono()
    .use("*", crearMiddlewareOrigenCsrf(db, "https://app.example.com"))
    .post("/mutar", (c) => c.json({ ok: true }));
}

describe("protección de origen CSRF", () => {
  it("permite únicamente el origen configurado", async () => {
    const respuesta = await app().request("/mutar", {
      method: "POST",
      headers: { Origin: "https://app.example.com" },
    });
    expect(respuesta.status).toBe(200);
  });

  it("rechaza un origen ajeno y la ausencia de origen", async () => {
    expect(
      (
        await app().request("/mutar", {
          method: "POST",
          headers: { Origin: "https://evil.example" },
        })
      ).status,
    ).toBe(403);
    expect((await app().request("/mutar", { method: "POST" })).status).toBe(
      403,
    );
  });

  it("falla cerrado si no hay origen autorizado configurado", async () => {
    const sinConfiguracion = new Hono()
      .use("*", crearMiddlewareOrigenCsrf(db))
      .post("/mutar", (c) => c.json({ ok: true }));
    const respuesta = await sinConfiguracion.request("/mutar", {
      method: "POST",
      headers: { Origin: "https://app.example.com" },
    });
    expect(respuesta.status).toBe(403);
    expect(await respuesta.json()).toMatchObject({
      error: { codigo: "ORIGEN_NO_CONFIGURADO" },
    });
  });
});
