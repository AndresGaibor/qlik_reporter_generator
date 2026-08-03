import { describe, expect, test } from "bun:test";
import { crearRutasAutenticacionLocal } from "./rutas";

describe("rutas de autenticación local", () => {
  test("login escribe cookie HTTP-only", async () => {
    const app = crearRutasAutenticacionLocal({
      iniciarSesion: async () => ({
        token: "token-seguro",
        sesion: {
          usuario: {
            id: crypto.randomUUID(),
            nombre: "Ana",
            correo: "ana@example.com",
            rol: "usuario",
          },
          expiraEn: new Date(Date.now() + 1000).toISOString(),
        },
      }),
      cerrarSesion: async () => undefined,
      solicitarRestablecimiento: async () => ({ aceptada: true }),
      restablecerContrasena: async () => undefined,
      obtenerSesion: async () => null,
    });
    const respuesta = await app.request("/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        correo: "ana@example.com",
        contrasena: "Clave-segura-2026",
      }),
    });
    expect(respuesta.status).toBe(200);
    expect(respuesta.headers.get("set-cookie")).toContain("HttpOnly");
    expect(respuesta.headers.get("set-cookie")).toContain("SameSite=Lax");
  });
});
