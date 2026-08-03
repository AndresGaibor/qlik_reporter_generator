import { describe, expect, test, vi } from "vitest";
import { descargarArchivosSecuencialmente } from "./descargador-secuencial";

describe("descarga secuencial", () => {
  test("no inicia el segundo archivo antes de cerrar el primero", async () => {
    const eventos: string[] = [];
    const fetcher = vi.fn(async (url: string) => {
      eventos.push(`fetch:${url}`);
      return new Response(new Blob([url]), { status: 200 });
    });
    const carpeta = {
      getFileHandle: async (nombre: string) => ({
        createWritable: async () => ({
          write: async () => {
            eventos.push(`write:${nombre}`);
          },
          close: async () => {
            eventos.push(`close:${nombre}`);
          },
          abort: async () => {
            eventos.push(`abort:${nombre}`);
          },
        }),
      }),
    };
    await descargarArchivosSecuencialmente({
      archivos: [
        { nombre: "a.csv", tamano: 1, url: "a" },
        { nombre: "b.csv", tamano: 1, url: "b" },
      ],
      carpeta,
      fetcher,
    });
    expect(eventos.indexOf("close:a.csv")).toBeLessThan(
      eventos.indexOf("fetch:b"),
    );
  });
});
