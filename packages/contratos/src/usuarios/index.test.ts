import { describe, expect, test } from "bun:test";
import { esquemaCrearUsuario, esquemaUsuarioResumen } from "./index";

describe("contratos de usuarios", () => {
  test("acepta roles locales y límite diario opcional", () => {
    expect(
      esquemaCrearUsuario.parse({
        nombre: "Ana",
        correo: "ana@example.com",
        rol: "usuario",
        limiteDolaresDiarios: 12.5,
      }),
    ).toEqual({
      nombre: "Ana",
      correo: "ana@example.com",
      rol: "usuario",
      limiteDolaresDiarios: 12.5,
    });
  });

  test("la salida pública no permite secretos", () => {
    const resultado = esquemaUsuarioResumen.safeParse({
      id: crypto.randomUUID(),
      nombre: "Ana",
      correo: "ana@example.com",
      rol: "admin",
      activo: true,
      limiteDolaresDiarios: null,
      contrasenaHash: "secreto",
    });
    expect(resultado.success).toBe(true);
    if (resultado.success)
      expect("contrasenaHash" in resultado.data).toBe(false);
  });
});
