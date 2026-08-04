import { describe, expect, test } from "bun:test";
import { crearManifiestoArchivos } from "./repositorio-ejecuciones-postgres";

const archivos = [
  {
    nombre: "parte-001.csv.gz",
    objeto: "reportes/r1/e1/parte-001.csv.gz",
    bytes: 120n,
    expiraEn: new Date("2026-08-03T12:00:00.000Z"),
  },
];

describe("manifiesto de archivos existentes", () => {
  test("vuelve a firmar aunque la fecha guardada ya haya vencido", async () => {
    let firmas = 0;
    const manifiesto = await crearManifiestoArchivos(
      archivos,
      {
        existe: async () => true,
        firmar: async () => {
          firmas += 1;
          return "https://storage.example/firma-nueva";
        },
      },
      15,
    );

    expect(firmas).toBe(1);
    expect(manifiesto[0]).toEqual({
      nombre: "parte-001.csv.gz",
      tamano: 120,
      url: "https://storage.example/firma-nueva",
    });
  });

  test("rechaza la descarga cuando el objeto ya no existe", async () => {
    let firmas = 0;
    await expect(
      crearManifiestoArchivos(
        archivos,
        {
          existe: async () => false,
          firmar: async () => {
            firmas += 1;
            return "no-debe-firmarse";
          },
        },
        15,
      ),
    ).rejects.toThrow("ya no están disponibles");
    expect(firmas).toBe(0);
  });

  test("rechaza un registro completado sin archivos", async () => {
    await expect(
      crearManifiestoArchivos(
        [],
        {
          existe: async () => true,
          firmar: async () => "url",
        },
        15,
      ),
    ).rejects.toThrow("ya no están disponibles");
  });
});
