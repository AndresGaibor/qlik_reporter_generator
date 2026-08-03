import { describe, expect, test } from "bun:test";
import { ServicioAutenticacionLocal } from "./servicio-autenticacion";

function crearRepositorio() {
  const usuario = {
    id: crypto.randomUUID(),
    nombre: "Ana",
    correo: "ana@example.com",
    rol: "usuario" as const,
    activo: true,
    contrasenaHash: "",
  };
  const tokens: Array<{ usuarioId: string; hash: string; usado: boolean }> = [];
  const sesiones: string[] = [];
  return {
    usuario,
    tokens,
    sesiones,
    repo: {
      buscarUsuarioPorCorreo: async (correo: string) =>
        correo === usuario.correo ? usuario : null,
      buscarUsuarioPorId: async (id: string) =>
        id === usuario.id ? usuario : null,
      guardarSesion: async (_usuarioId: string, hash: string) => {
        sesiones.push(hash);
      },
      revocarSesion: async () => undefined,
      guardarTokenContrasena: async (usuarioId: string, hash: string) => {
        tokens.push({ usuarioId, hash, usado: false });
      },
      consumirTokenContrasena: async (hash: string) => {
        const token = tokens.find((item) => item.hash === hash && !item.usado);
        if (!token) return null;
        token.usado = true;
        return token.usuarioId;
      },
      actualizarContrasena: async (_id: string, hash: string) => {
        usuario.contrasenaHash = hash;
      },
    },
  };
}

describe("ServicioAutenticacionLocal", () => {
  test("usa Argon2id y almacena la sesión hasheada", async () => {
    const contexto = crearRepositorio();
    contexto.usuario.contrasenaHash = await Bun.password.hash(
      "Clave-segura-2026",
      { algorithm: "argon2id" },
    );
    const servicio = new ServicioAutenticacionLocal(contexto.repo, {
      enviar: async () => undefined,
    });
    const resultado = await servicio.iniciarSesion({
      correo: contexto.usuario.correo,
      contrasena: "Clave-segura-2026",
    });
    expect(resultado.token.length).toBeGreaterThan(32);
    expect(contexto.sesiones[0]).not.toBe(resultado.token);
    expect(
      await Bun.password.verify(
        "Clave-segura-2026",
        contexto.usuario.contrasenaHash,
      ),
    ).toBe(true);
  });

  test("restablecimiento es indistinguible y el token se usa una sola vez", async () => {
    const contexto = crearRepositorio();
    const enviados: string[] = [];
    const servicio = new ServicioAutenticacionLocal(contexto.repo, {
      enviar: async ({ html }) => {
        enviados.push(html);
      },
    });
    expect(
      await servicio.solicitarRestablecimiento("nadie@example.com"),
    ).toEqual({ aceptada: true });
    expect(
      await servicio.solicitarRestablecimiento(contexto.usuario.correo),
    ).toEqual({ aceptada: true });
    const token = enviados[0].match(/token=([^"&]+)/)?.[1];
    expect(token).toBeTruthy();
    if (!token) throw new Error("No se generó token");
    await servicio.restablecerContrasena(token, "Otra-clave-segura-2026");
    await expect(
      servicio.restablecerContrasena(token, "Tercera-clave-segura-2026"),
    ).rejects.toThrow();
  });

  test("un usuario desactivado no inicia sesión", async () => {
    const contexto = crearRepositorio();
    contexto.usuario.activo = false;
    contexto.usuario.contrasenaHash = await Bun.password.hash(
      "Clave-segura-2026",
      { algorithm: "argon2id" },
    );
    const servicio = new ServicioAutenticacionLocal(contexto.repo, {
      enviar: async () => undefined,
    });
    await expect(
      servicio.iniciarSesion({
        correo: contexto.usuario.correo,
        contrasena: "Clave-segura-2026",
      }),
    ).rejects.toThrow("Credenciales inválidas");
  });
});
