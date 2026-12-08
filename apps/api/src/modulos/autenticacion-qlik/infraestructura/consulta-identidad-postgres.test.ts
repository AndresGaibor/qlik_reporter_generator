import { describe, expect, it } from "bun:test";
import { obtenerEntornoPredeterminado } from "./consulta-identidad-postgres.js";

function dbFalso(
  organizaciones: Array<{ id: string; estado: string }>,
  tenants: Array<{
    id: string;
    host: string;
    organizacionId: string;
    estado: string;
    esPrincipal: boolean;
  }>,
) {
  return {
    query: {
      organizaciones: { findMany: async () => organizaciones },
      tenantsQlik: { findMany: async () => tenants },
    },
  } as never;
}

describe("obtenerEntornoPredeterminado", () => {
  it("usa el único tenant activo aunque existan organizaciones vacías", async () => {
    const tenant = {
      id: "tenant-1",
      host: "empresa.qlikcloud.com",
      organizacionId: "org-1",
      estado: "activo",
      esPrincipal: true,
    };
    const entorno = await obtenerEntornoPredeterminado(
      dbFalso(
        [
          { id: "org-1", estado: "activa" },
          { id: "org-2", estado: "activa" },
        ],
        [tenant],
      ),
    );

    expect(entorno?.id).toBe("tenant-1");
  });

  it("no elige entorno con varios tenants de varias organizaciones", async () => {
    const entorno = await obtenerEntornoPredeterminado(
      dbFalso(
        [
          { id: "org-1", estado: "activa" },
          { id: "org-2", estado: "activa" },
        ],
        [
          {
            id: "tenant-1",
            host: "uno.qlikcloud.com",
            organizacionId: "org-1",
            estado: "activo",
            esPrincipal: true,
          },
          {
            id: "tenant-2",
            host: "dos.qlikcloud.com",
            organizacionId: "org-2",
            estado: "activo",
            esPrincipal: true,
          },
        ],
      ),
    );

    expect(entorno).toBeNull();
  });
});
