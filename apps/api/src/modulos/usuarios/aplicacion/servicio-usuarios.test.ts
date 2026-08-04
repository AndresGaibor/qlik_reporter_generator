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
        actualizarPermisos: async () => undefined,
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

test("actualiza permisos de tablas y universos en una sola operación", async () => {
  const recibidos: unknown[] = [];
  const servicio = new ServicioUsuarios(
    {
      listar: async () => [],
      crear: async () => {
        throw new Error("No usado");
      },
      editar: async () => null,
      guardarTokenActivacion: async () => undefined,
      actualizarPermisos: async (usuarioId, tablaIds, universoIds) => {
        recibidos.push({ usuarioId, tablaIds, universoIds });
      },
    },
    { enviar: async () => undefined },
  );

  await servicio.actualizarPermisos("usuario-1", {
    tablaIds: [
      "11111111-1111-4111-8111-111111111111",
      "11111111-1111-4111-8111-111111111111",
    ],
    universoIds: ["22222222-2222-4222-8222-222222222222"],
  });

  expect(recibidos).toEqual([
    {
      usuarioId: "usuario-1",
      tablaIds: ["11111111-1111-4111-8111-111111111111"],
      universoIds: ["22222222-2222-4222-8222-222222222222"],
    },
  ]);
});
