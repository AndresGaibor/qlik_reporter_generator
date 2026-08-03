import { describe, expect, test } from "vitest";
import { alternarPermiso } from "./permisos-usuario";

describe("alternarPermiso", () => {
  test("agrega una tabla sin duplicarla y conserva universos", () => {
    const inicial = { tablaIds: ["tabla-1"], universoIds: ["universo-1"] };
    const unaVez = alternarPermiso(inicial, "tabla", "tabla-2", true);
    const dosVeces = alternarPermiso(unaVez, "tabla", "tabla-2", true);

    expect(dosVeces).toEqual({
      tablaIds: ["tabla-1", "tabla-2"],
      universoIds: ["universo-1"],
    });
  });

  test("elimina solo el permiso indicado", () => {
    expect(
      alternarPermiso(
        { tablaIds: ["tabla-1"], universoIds: ["universo-1", "universo-2"] },
        "universo",
        "universo-1",
        false,
      ),
    ).toEqual({ tablaIds: ["tabla-1"], universoIds: ["universo-2"] });
  });
});
