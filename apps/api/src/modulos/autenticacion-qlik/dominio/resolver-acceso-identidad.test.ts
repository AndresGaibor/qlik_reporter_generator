import { describe, expect, it } from "bun:test";
import { resolverOrigenAcceso } from "./resolver-acceso-identidad.js";

describe("resolverOrigenAcceso", () => {
  it("usa la identidad Qlik ya vinculada", () => {
    expect(
      resolverOrigenAcceso({
        tieneIdentidadVinculada: true,
        tieneUsuarioPorCorreo: false,
        esSuperadminExplicito: true,
      }),
    ).toBe("identidad_existente");
  });

  it("vincula por correo pre-registrado", () => {
    expect(
      resolverOrigenAcceso({
        tieneIdentidadVinculada: false,
        tieneUsuarioPorCorreo: true,
        esSuperadminExplicito: false,
      }),
    ).toBe("correo_registrado");
  });

  it("solo crea superadmin con el correo configurado explícitamente", () => {
    expect(
      resolverOrigenAcceso({
        tieneIdentidadVinculada: false,
        tieneUsuarioPorCorreo: false,
        esSuperadminExplicito: true,
      }),
    ).toBe("bootstrap_superadmin");
  });

  it("deniega una identidad desconocida aunque exista un superadmin en la organización", () => {
    expect(
      resolverOrigenAcceso({
        tieneIdentidadVinculada: false,
        tieneUsuarioPorCorreo: false,
        esSuperadminExplicito: false,
      }),
    ).toBe("denegado");
  });
});
