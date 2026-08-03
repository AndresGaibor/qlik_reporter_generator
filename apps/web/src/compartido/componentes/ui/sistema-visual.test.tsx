import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, expect, test } from "vitest";
import {
  NotificacionesProvider,
  useNotificaciones,
} from "../feedback/notificaciones";
import { BadgeEstado } from "./badge-estado";
import { EstadoVacio } from "./estado-vacio";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
});

function montar(elemento: React.ReactNode) {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root?.render(elemento));
  return container;
}

test("estado vacío explica el siguiente paso y expone una acción", () => {
  const vista = montar(
    <EstadoVacio
      icono="file-text"
      titulo="Todavía no hay reportes"
      descripcion="Crea una definición segura para comenzar."
      accion={<button type="button">Crear reporte</button>}
    />,
  );
  expect(vista.querySelector("[data-estado-vacio]")).not.toBeNull();
  expect(vista.querySelector("h2")?.textContent).toBe(
    "Todavía no hay reportes",
  );
  expect(vista.querySelector("button")?.textContent).toBe("Crear reporte");
});

test("badge de estado comunica texto y tono semántico", () => {
  const vista = montar(<BadgeEstado estado="completada" />);
  const badge = vista.querySelector("[data-badge-estado]");
  expect(badge?.textContent).toBe("Completada");
  expect(badge?.getAttribute("data-tono")).toBe("exito");
});

function DisparadorAviso() {
  const avisos = useNotificaciones();
  return (
    <button
      type="button"
      onClick={() => avisos.mostrarExito("Cambios guardados")}
    >
      Avisar
    </button>
  );
}

test("notificación es accesible y cabe en pantallas pequeñas", () => {
  const vista = montar(
    <NotificacionesProvider>
      <DisparadorAviso />
    </NotificacionesProvider>,
  );
  act(() => vista.querySelector("button")?.click());
  const aviso = vista.querySelector('[role="status"]');
  expect(aviso?.textContent).toContain("Cambios guardados");
  expect(aviso?.className).toContain("w-[calc(100vw-2rem)]");
  expect(aviso?.querySelector('[aria-label="Cerrar aviso"]')).not.toBeNull();
});
