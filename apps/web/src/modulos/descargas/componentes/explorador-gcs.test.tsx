import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import { SeccionExploradorGcs } from "./explorador-gcs";

let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
});

function montar(overrides: {
  puedeEliminar?: boolean;
  onEliminarArchivo?: (nombre: string) => void;
}) {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => {
    root?.render(
      <SeccionExploradorGcs
        titulo="Contenido"
        nombreRaiz="Mi carpeta"
        rutaActual=""
        datos={{
          bucket: "bucket",
          prefijoBase: "POCs/",
          ruta: "",
          carpetaUsuario: "ana",
          carpetas: ["ventas/"],
          archivos: [
            {
              nombre: "conciliacion-noviembre.csv.gz",
              formato: "CSV.GZ",
              tamano: 1024,
              fecha: "2026-12-01T10:00:00.000Z",
            },
            {
              nombre: "cartera.parquet",
              formato: "PARQUET",
              tamano: 2048,
              fecha: null,
            },
          ],
        }}
        cargando={false}
        error={null}
        onAbrirCarpeta={vi.fn()}
        onDescargar={vi.fn()}
        onNavegarRuta={vi.fn()}
        onVolverError={vi.fn()}
        onReintentar={vi.fn()}
        puedeEliminar={overrides.puedeEliminar}
        onEliminarArchivo={overrides.onEliminarArchivo}
      />,
    );
  });
  return container;
}

function escribir(valor: string) {
  const input = container?.querySelector<HTMLInputElement>(
    'input[type="search"]',
  );
  if (!input) throw new Error("No se encontró el buscador");
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set;
  act(() => {
    setter?.call(input, valor);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

test("muestra tabla, formatos reconocibles y conteo", () => {
  const c = montar({});
  expect(c.textContent).toContain("1 carpeta · 2 archivos");
  expect(c.textContent).toContain("CSV comprimido");
  expect(c.textContent).toContain("Parquet");
  expect(c.textContent).toContain("ventas");
  expect(c.querySelectorAll("tbody tr")).toHaveLength(3);
});

test("busca en la carpeta y permite limpiar sin coincidencias", () => {
  const c = montar({});
  escribir("no-existe");
  expect(c.textContent).toContain("No hay coincidencias");
  const limpiar = [...c.querySelectorAll("button")].find(
    (boton) => boton.textContent === "Limpiar búsqueda",
  );
  act(() => limpiar?.click());
  expect(c.textContent).toContain("conciliacion-noviembre.csv.gz");
});

test("la eliminación está en un menú secundario y solo aparece autorizada", () => {
  const onEliminar = vi.fn();
  const c = montar({ puedeEliminar: true, onEliminarArchivo: onEliminar });
  const menu = c.querySelector<HTMLButtonElement>(
    '[aria-label="Más acciones para cartera.parquet"]',
  );
  expect(menu).not.toBeNull();
  act(() => menu?.click());
  const eliminar = [...c.querySelectorAll("button")].find(
    (boton) => boton.textContent === "Eliminar",
  );
  act(() => eliminar?.click());
  expect(onEliminar).toHaveBeenCalledWith("cartera.parquet");
});

test("sin autorización no hay menú de eliminación", () => {
  const c = montar({ puedeEliminar: false });
  expect(
    c.querySelector('[aria-label="Más acciones para cartera.parquet"]'),
  ).toBeNull();
});
