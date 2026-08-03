import { describe, expect, test } from "bun:test";
import { ServicioUsuarios } from "./servicio-usuarios";

describe("ServicioUsuarios", () => {
  test("crear usuario genera activación y correo sin exponer token en la salida", async () => {
    const correos: string[] = [];
    let tokenGuardado = "";
    const servicio = new ServicioUsuarios(
      {
        listar: async () => [],
        crear: async (entrada) => ({
          id: crypto.randomUUID(),
          ...entrada,
          activo: true,
        }),
        editar: async () => null,
        guardarTokenActivacion: async (_id, hash) => {
          tokenGuardado = hash;
        },
      },
      {
        enviar: async ({ html }) => {
          correos.push(html);
        },
      },
    );
    const usuario = await servicio.crear({
      nombre: "Luis",
      correo: "luis@example.com",
      rol: "usuario",
      limiteDolaresDiarios: null,
    });
    expect(tokenGuardado.length).toBeGreaterThan(20);
    expect(correos[0]).toContain("token=");
    expect(JSON.stringify(usuario)).not.toContain("token=");
  });
});
