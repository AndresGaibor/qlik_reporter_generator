import { expect, test } from "vitest";
import { sanitizarDetalleSoporte } from "./sanitizar-detalle";

test("conserva mensajes seguros", () => {
  expect(sanitizarDetalleSoporte("El servidor no responde")).toBe(
    "El servidor no responde",
  );
  expect(sanitizarDetalleSoporte(undefined)).toBe("");
});

test("oculta cabeceras y credenciales", () => {
  const texto = sanitizarDetalleSoporte(
    "Authorization: Bearer abc123.def456 password=hunter2 token=abc123",
  );
  expect(texto).not.toContain("Bearer");
  expect(texto).not.toContain("hunter2");
  expect(texto).not.toContain("abc123");
  expect(texto).toContain("[cabecera omitida]");
});

test("oculta tokens JWT y valores largos", () => {
  const jwt =
    "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.firmaSeguraDeEjemplo";
  const texto = sanitizarDetalleSoporte(`Sesión inválida ${jwt}`);
  expect(texto).not.toContain(jwt);
  expect(texto).toContain("[token omitido]");
});

test("oculta consultas SQL", () => {
  const texto = sanitizarDetalleSoporte(
    "Fallo al ejecutar SELECT * FROM usuarios WHERE correo = 'x'",
  );
  expect(texto).not.toContain("SELECT");
  expect(texto).toContain("[consulta SQL omitida]");
});

test("oculta trazas y rutas internas", () => {
  const texto = sanitizarDetalleSoporte(
    "Error interno\n    at handler (/srv/app/src/reportes.ts:42:13)",
  );
  expect(texto).not.toContain("reportes.ts");
  expect(texto).not.toContain("/srv/");
  expect(texto).not.toContain("at handler");
});

test("oculta correos de otros usuarios", () => {
  const texto = sanitizarDetalleSoporte(
    "No se encontró el usuario persona@empresa.com",
  );
  expect(texto).not.toContain("persona@empresa.com");
  expect(texto).toContain("[correo omitido]");
});

test("limita el tamaño del detalle", () => {
  const texto = sanitizarDetalleSoporte("dato ".repeat(400));
  expect(texto.length).toBeLessThanOrEqual(401);
  expect(texto.endsWith("…")).toBe(true);
});
