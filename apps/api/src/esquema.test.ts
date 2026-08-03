import { describe, expect, test } from "bun:test";
import { getTableConfig } from "drizzle-orm/pg-core";
import {
  auditoria,
  configuracion,
  roles,
  sesiones,
  tokensContrasena,
  usuarios,
} from "./plataforma/persistencia/esquema";

const nombres = (tabla: Parameters<typeof getTableConfig>[0]) =>
  getTableConfig(tabla).columns.map((columna) => columna.name);

describe("esquema local de reportes", () => {
  test("expone las tablas base sin depender de Qlik", () => {
    expect(getTableConfig(roles).name).toBe("roles");
    expect(getTableConfig(usuarios).name).toBe("usuarios");
    expect(getTableConfig(configuracion).name).toBe("configuracion");
    expect(getTableConfig(tokensContrasena).name).toBe("tokens_contrasena");
    expect(getTableConfig(sesiones).name).toBe("sesiones");
    expect(getTableConfig(auditoria).name).toBe("auditoria");
  });

  test("usuarios exige correo, contraseña y rol", () => {
    expect(nombres(usuarios)).toEqual(
      expect.arrayContaining(["correo", "contrasena_hash", "rol_id", "activo"]),
    );
  });

  test("configuracion conserva secretos cifrados y singleton", () => {
    expect(nombres(configuracion)).toEqual(
      expect.arrayContaining([
        "singleton",
        "google_json_cifrado",
        "smtp_contrasena_cifrada",
        "proyecto_id",
        "dataset",
        "bucket",
      ]),
    );
  });
});
