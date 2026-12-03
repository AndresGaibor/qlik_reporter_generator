import { afterEach, expect, test, vi } from "vitest";
import { iniciarSesionPorCorreo } from "./api";

afterEach(() => vi.unstubAllGlobals());

test("devuelve la URL cuando el API responde JSON", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            exito: true,
            datos: { url: "https://qlik.example" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
    ),
  );
  await expect(iniciarSesionPorCorreo("a@b.com")).resolves.toMatchObject({
    exito: true,
    datos: { url: "https://qlik.example" },
  });
});

test("traduce una página HTML de reinicio a un mensaje amigable", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("<!DOCTYPE html>", { status: 502 })),
  );
  await expect(iniciarSesionPorCorreo("a@b.com")).rejects.toThrow(
    "El servidor se está reiniciando",
  );
});

test("traduce un fallo de red a un mensaje comprensible", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }),
  );
  await expect(iniciarSesionPorCorreo("a@b.com")).rejects.toThrow(
    "No se pudo conectar con el servidor",
  );
});
