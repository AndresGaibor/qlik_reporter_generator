import { ErrorClienteApi } from "@/compartido/api/cliente";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ModalCrearReporteDesdePlantilla } from "./modal-crear-reporte-desde-plantilla";

const api = vi.hoisted(() => ({
  crearReporteDesdePlantilla: vi.fn(),
  obtenerEspaciosReporte: vi.fn(),
  obtenerPlantillasDataflowReporte: vi.fn(),
}));
vi.mock("@/modulos/reportes/api", () => api);

interface Diferido<T> {
  promise: Promise<T>;
  resolve: (valor: T) => void;
}

// El lib del proyecto es ES2022, que no declara Promise.withResolvers.
function diferido<T>(): Diferido<T> {
  return (
    Promise as unknown as { withResolvers<T>(): Diferido<T> }
  ).withResolvers<T>();
}

const tenant = {
  id: "tenant-1",
  nombre: "Corporación",
  host: "tenant.qlikcloud.com",
};
const plantillaBase = { id: "base-1", nombre: "Base Ventas" };

let container: HTMLDivElement;
let root: Root;
let client: QueryClient;

function nuevoCliente() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

interface PropsExtra {
  abierto?: boolean;
  tenant?: typeof tenant;
  plantillas?: Array<{ id: string; nombre: string }>;
  onCerrar?: () => void;
  onCreado?: (
    resultado: { id: string; nombre: string },
    tenantId: string,
    opciones?: { mostrarAviso: boolean },
  ) => void;
  espacios?: Array<{
    id: string;
    nombre: string;
    tipo: "personal" | "shared";
    puedeCrear?: boolean;
    puedeMover?: boolean;
  }>;
  nombresExistentes?: string[];
  onRefrescarListado?: (tenantId: string) => void;
  puedeConfigurarPlantillas?: boolean;
  creacionEspacioHabilitada?: boolean;
}

async function montar(extra: PropsExtra = {}) {
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <ModalCrearReporteDesdePlantilla
          abierto={extra.abierto ?? true}
          tenant={extra.tenant ?? tenant}
          puedeConfigurarPlantillas={extra.puedeConfigurarPlantillas}
          creacionEspacioHabilitada={extra.creacionEspacioHabilitada}
          onCerrar={extra.onCerrar ?? vi.fn()}
          onCreado={extra.onCreado ?? vi.fn()}
          onRefrescarListado={extra.onRefrescarListado}
          nombresExistentes={extra.nombresExistentes}
        />
      </QueryClientProvider>,
    );
  });
}

async function esperarFormulario() {
  await vi.waitFor(() =>
    expect(container.textContent).toContain("Crear y editar en Qlik"),
  );
}

function boton(texto: string) {
  return [...container.querySelectorAll("button")].find((item) =>
    item.textContent?.includes(texto),
  );
}

function inputNombre() {
  const input = container.querySelector<HTMLInputElement>(
    "#nombre-reporte-dataflow",
  );
  if (!input) throw new Error("No se encontró el campo de nombre");
  return input;
}

function escribirNombre(valor: string) {
  const input = inputNombre();
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set;
  act(() => {
    setter?.call(input, valor);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function ventanaProvisional() {
  return {
    location: { href: "about:blank" },
    opener: window,
    closed: false,
    close: vi.fn(),
  };
}

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  client = nuevoCliente();
  api.crearReporteDesdePlantilla.mockReset();
  api.obtenerEspaciosReporte.mockReset();
  api.obtenerPlantillasDataflowReporte.mockReset();
  api.obtenerEspaciosReporte.mockResolvedValue([
    {
      id: "personal-1",
      nombre: "Personal",
      tipo: "personal",
      puedeCrear: true,
      puedeMover: true,
    },
  ]);
  api.obtenerPlantillasDataflowReporte.mockResolvedValue([plantillaBase]);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

test("preselecciona la única plantilla, sugiere el nombre y crea con el payload explícito", async () => {
  api.crearReporteDesdePlantilla.mockResolvedValue({
    id: "copia-1",
    nombre: "Copia de Base Ventas",
  });
  const ventana = ventanaProvisional();
  const abrir = vi.spyOn(window, "open").mockReturnValue(ventana as never);
  const onCreado = vi.fn();
  const onCerrar = vi.fn();

  await montar({ onCreado, onCerrar });
  await esperarFormulario();
  expect(inputNombre().value).toBe("Copia de Base Ventas");

  await act(async () => boton("Crear y editar en Qlik")?.click());

  expect(abrir).toHaveBeenCalledWith("about:blank", "_blank");
  expect(api.crearReporteDesdePlantilla).toHaveBeenCalledWith(
    "Copia de Base Ventas",
    "base-1",
    null,
  );
  expect(ventana.opener).toBeNull();
  expect(ventana.location.href).toBe(
    "https://tenant.qlikcloud.com/dataflow/copia-1/editor",
  );
  expect(onCreado).toHaveBeenCalledWith(
    { id: "copia-1", nombre: "Copia de Base Ventas" },
    "tenant-1",
    { mostrarAviso: true },
  );
  expect(onCerrar).toHaveBeenCalledOnce();
});

test("con varias plantillas exige selección y conserva un nombre personalizado", async () => {
  api.obtenerPlantillasDataflowReporte.mockResolvedValue([
    plantillaBase,
    { id: "base-2", nombre: "Base Clientes" },
  ]);
  api.crearReporteDesdePlantilla.mockResolvedValue({
    id: "copia-2",
    nombre: "Mi consolidado",
  });
  vi.spyOn(window, "open").mockReturnValue(ventanaProvisional() as never);

  await montar();
  await esperarFormulario();
  expect(inputNombre().value).toBe("");
  expect(boton("Crear y editar en Qlik")?.hasAttribute("disabled")).toBe(true);

  await act(async () =>
    container
      .querySelector<HTMLButtonElement>('[aria-haspopup="dialog"]')
      ?.click(),
  );
  await act(async () =>
    [...container.querySelectorAll("button")]
      .find((item) => item.textContent?.includes("Base Clientes"))
      ?.click(),
  );
  expect(inputNombre().value).toBe("Copia de Base Clientes");

  escribirNombre("Mi consolidado");
  await act(async () =>
    container
      .querySelector<HTMLButtonElement>('[aria-haspopup="dialog"]')
      ?.click(),
  );
  await act(async () =>
    [...container.querySelectorAll("button")]
      .find((item) => item.textContent?.includes("Base Ventas"))
      ?.click(),
  );
  expect(inputNombre().value).toBe("Mi consolidado");
  expect(boton("Crear y editar en Qlik")?.hasAttribute("disabled")).toBe(false);
});

test("valida nombre vacío, solo espacios, 255 y más de 255 caracteres", async () => {
  await montar();
  await esperarFormulario();
  expect(boton("Crear y editar en Qlik")?.hasAttribute("disabled")).toBe(false);

  escribirNombre("   ");
  expect(container.textContent).toContain("Introduce un nombre.");
  expect(boton("Crear y editar en Qlik")?.hasAttribute("disabled")).toBe(true);

  escribirNombre("a".repeat(255));
  expect(boton("Crear y editar en Qlik")?.hasAttribute("disabled")).toBe(false);
  expect(container.textContent).toContain("255/255");

  escribirNombre("a".repeat(256));
  expect(container.textContent).toContain(
    "Utiliza un máximo de 255 caracteres.",
  );
  expect(boton("Crear y editar en Qlik")?.hasAttribute("disabled")).toBe(true);
});

test("evita envíos duplicados con clics y Enter mientras crea", async () => {
  const pendiente = diferido<{ id: string; nombre: string }>();
  api.crearReporteDesdePlantilla.mockImplementation(() => pendiente.promise);
  vi.spyOn(window, "open").mockReturnValue(ventanaProvisional() as never);

  await montar();
  await esperarFormulario();
  const formulario = container.querySelector("form");
  if (!formulario) throw new Error("No se encontró el formulario");

  await act(async () => {
    formulario.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    );
    formulario.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    );
    boton("Creando reporte")?.click();
  });
  expect(api.crearReporteDesdePlantilla).toHaveBeenCalledTimes(1);
  expect(container.textContent).toContain("Creando reporte…");

  await act(async () => pendiente.resolve({ id: "copia-1", nombre: "Copia" }));
  expect(api.crearReporteDesdePlantilla).toHaveBeenCalledTimes(1);
});

test("muestra carga, error de consulta y permite reintentar", async () => {
  const pendiente = diferido<Array<{ id: string; nombre: string }>>();
  api.obtenerPlantillasDataflowReporte
    .mockImplementationOnce(() => pendiente.promise)
    .mockRejectedValueOnce(
      new ErrorClienteApi("Sesión expirada", 401, "NO_AUTENTICADO"),
    )
    .mockResolvedValueOnce([plantillaBase]);

  await montar();
  expect(container.textContent).toContain("Cargando plantillas…");
  await act(async () => pendiente.resolve([]));

  await montar({ abierto: false });
  await montar({ abierto: true });

  await vi.waitFor(() =>
    expect(container.textContent).toContain(
      "No se pudieron cargar las plantillas",
    ),
  );
  expect(container.textContent).toContain("Tu sesión expiró");

  await act(async () => boton("Reintentar")?.click());
  await esperarFormulario();
  expect(api.obtenerPlantillasDataflowReporte).toHaveBeenCalledTimes(3);
});

test("distingue lista vacía y muestra la ruta administrativa solo a administradores", async () => {
  api.obtenerPlantillasDataflowReporte.mockResolvedValue([]);

  await montar({ puedeConfigurarPlantillas: true });
  await vi.waitFor(() =>
    expect(container.textContent).toContain("No hay plantillas disponibles"),
  );
  expect(container.textContent).toContain(
    "Configura una plantilla para este entorno.",
  );
  expect(
    container.querySelector<HTMLAnchorElement>('a[href="/configuracion"]'),
  ).not.toBeNull();

  await act(async () => root.unmount());
  root = createRoot(container);
  client = nuevoCliente();
  await montar({ puedeConfigurarPlantillas: false });
  await vi.waitFor(() =>
    expect(container.textContent).toContain("Contacta al administrador"),
  );
  expect(container.querySelector('a[href="/configuracion"]')).toBeNull();
});

test("si el navegador bloquea la ventana muestra el éxito y permite abrir Qlik sin repetir el POST", async () => {
  api.crearReporteDesdePlantilla.mockResolvedValue({
    id: "copia-1",
    nombre: "Copia de Base Ventas",
  });
  const abrir = vi.spyOn(window, "open").mockReturnValue(null);
  const onCreado = vi.fn();

  await montar({ onCreado });
  await esperarFormulario();
  await act(async () => boton("Crear y editar en Qlik")?.click());

  await vi.waitFor(() =>
    expect(container.textContent).toContain("Reporte creado"),
  );
  expect(container.textContent).toContain(
    "El navegador bloqueó la apertura del editor",
  );
  expect(onCreado).toHaveBeenCalledOnce();
  expect(api.crearReporteDesdePlantilla).toHaveBeenCalledOnce();

  await act(async () => boton("Abrir en Qlik")?.click());
  expect(abrir).toHaveBeenLastCalledWith(
    "https://tenant.qlikcloud.com/dataflow/copia-1/editor",
    "_blank",
    "noopener",
  );
  expect(api.crearReporteDesdePlantilla).toHaveBeenCalledOnce();
});

test("conserva la copia y advierte si el catálogo o la ubicación no se confirman", async () => {
  api.crearReporteDesdePlantilla.mockResolvedValue({
    id: "copia-1",
    nombre: "Copia de Base Ventas",
    ubicacionVerificada: false,
    registroPendiente: true,
  });
  const abrir = vi.spyOn(window, "open").mockReturnValue(null);
  const onCreado = vi.fn();

  await montar({ onCreado });
  await esperarFormulario();
  await act(async () => boton("Crear y editar en Qlik")?.click());

  await vi.waitFor(() =>
    expect(container.textContent).toContain(
      "No se pudo confirmar la ubicación final",
    ),
  );
  expect(container.textContent).toContain(
    "registro en el catálogo quedó pendiente",
  );
  expect(onCreado).toHaveBeenCalledOnce();
  expect(api.crearReporteDesdePlantilla).toHaveBeenCalledOnce();
  await act(async () => boton("Abrir en Qlik")?.click());
  expect(abrir).toHaveBeenLastCalledWith(
    "https://tenant.qlikcloud.com/dataflow/copia-1/editor",
    "_blank",
    "noopener",
  );
  expect(api.crearReporteDesdePlantilla).toHaveBeenCalledOnce();
});

test("si la ventana se cierra durante la creación muestra el éxito local", async () => {
  api.crearReporteDesdePlantilla.mockResolvedValue({
    id: "copia-1",
    nombre: "Copia de Base Ventas",
  });
  const ventana = { ...ventanaProvisional(), closed: true, close: vi.fn() };
  vi.spyOn(window, "open").mockReturnValue(ventana as never);

  await montar();
  await esperarFormulario();
  await act(async () => boton("Crear y editar en Qlik")?.click());

  await vi.waitFor(() =>
    expect(container.textContent).toContain("Reporte creado"),
  );
  expect(container.textContent).toContain(
    "La ventana del editor se cerró durante la creación",
  );
  expect(container.textContent).toContain("Abrir en Qlik");
});

test("si falla la redirección informa que el reporte sí se creó", async () => {
  api.crearReporteDesdePlantilla.mockResolvedValue({
    id: "copia-1",
    nombre: "Copia de Base Ventas",
  });
  const ventana = ventanaProvisional();
  Object.defineProperty(ventana, "location", {
    value: {
      set href(_valor: string) {
        throw new Error("bloqueado");
      },
    },
  });
  vi.spyOn(window, "open").mockReturnValue(ventana as never);

  await montar();
  await esperarFormulario();
  await act(async () => boton("Crear y editar en Qlik")?.click());

  await vi.waitFor(() =>
    expect(container.textContent).toContain("Reporte creado"),
  );
  expect(container.textContent).toContain(
    "no pudimos abrir el editor automáticamente",
  );
  expect(container.textContent).not.toContain("No se pudo crear el reporte");
});

test("un error de autorización conserva nombre y selección", async () => {
  api.crearReporteDesdePlantilla.mockRejectedValue(
    new ErrorClienteApi(
      "No tienes permiso para realizar esta acción.",
      403,
      "SIN_PERMISOS",
    ),
  );
  const ventana = ventanaProvisional();
  vi.spyOn(window, "open").mockReturnValue(ventana as never);

  await montar();
  await esperarFormulario();
  escribirNombre("Mi reporte");
  await act(async () => boton("Crear y editar en Qlik")?.click());

  await vi.waitFor(() =>
    expect(container.textContent).toContain("No se pudo crear el reporte"),
  );
  expect(container.textContent).toContain("No tienes permiso");
  expect(inputNombre().value).toBe("Mi reporte");
  expect(ventana.close).toHaveBeenCalledOnce();
});

test("si la plantilla dejó de estar disponible actualiza la lista y pide una nueva selección", async () => {
  api.obtenerPlantillasDataflowReporte
    .mockResolvedValueOnce([plantillaBase])
    .mockResolvedValueOnce([{ id: "base-2", nombre: "Base Clientes" }]);
  api.crearReporteDesdePlantilla.mockRejectedValue(
    new ErrorClienteApi(
      "La plantilla ya no está disponible",
      404,
      "DATAFLOW_BASE_NO_DISPONIBLE_EN_TENANT",
    ),
  );
  vi.spyOn(window, "open").mockReturnValue(ventanaProvisional() as never);

  await montar();
  await esperarFormulario();
  escribirNombre("Nombre personalizado");
  await act(async () => boton("Crear y editar en Qlik")?.click());

  await vi.waitFor(() =>
    expect(container.textContent).toContain(
      "Esta plantilla ya no está disponible",
    ),
  );
  expect(api.obtenerPlantillasDataflowReporte).toHaveBeenCalledTimes(2);
  expect(inputNombre().value).toBe("Nombre personalizado");
  expect(boton("Crear y editar en Qlik")?.hasAttribute("disabled")).toBe(true);
});

test("un resultado desconocido no reintenta y ofrece actualizar el listado", async () => {
  api.crearReporteDesdePlantilla.mockRejectedValue(
    new ErrorClienteApi("Sin conexión", 0, "NETWORK_ERROR"),
  );
  vi.spyOn(window, "open").mockReturnValue(ventanaProvisional() as never);
  const onRefrescarListado = vi.fn();

  await montar({ onRefrescarListado });
  await esperarFormulario();
  await act(async () => boton("Crear y editar en Qlik")?.click());

  await vi.waitFor(() =>
    expect(container.textContent).toContain("Creación sin confirmar"),
  );
  expect(container.textContent).toContain(
    "Es posible que el reporte se haya creado",
  );
  expect(api.crearReporteDesdePlantilla).toHaveBeenCalledOnce();

  await act(async () => boton("Actualizar listado")?.click());
  expect(onRefrescarListado).toHaveBeenCalledWith("tenant-1");
  expect(api.crearReporteDesdePlantilla).toHaveBeenCalledOnce();
});

test("enfoca el primer campo y cierra con Escape salvo mientras crea", async () => {
  const onCerrar = vi.fn();
  const pendiente = diferido<{ id: string; nombre: string }>();
  api.crearReporteDesdePlantilla.mockImplementation(() => pendiente.promise);
  vi.spyOn(window, "open").mockReturnValue(ventanaProvisional() as never);

  await montar({ onCerrar });
  await esperarFormulario();
  await vi.waitFor(() =>
    expect(document.activeElement?.getAttribute("aria-haspopup")).toBe(
      "dialog",
    ),
  );

  await act(async () => {
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
  });
  expect(onCerrar).toHaveBeenCalledOnce();

  await act(async () => boton("Crear y editar en Qlik")?.click());
  await act(async () => {
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
  });
  expect(onCerrar).toHaveBeenCalledOnce();
  expect(boton("Cancelar")?.hasAttribute("disabled")).toBe(true);

  await act(async () => pendiente.resolve({ id: "copia-1", nombre: "Copia" }));
});

test("al cerrar y volver a abrir reinicia la selección, el nombre y los errores", async () => {
  api.crearReporteDesdePlantilla.mockRejectedValue(
    new ErrorClienteApi("Falló", 500, "QLIK_ERROR"),
  );
  vi.spyOn(window, "open").mockReturnValue(ventanaProvisional() as never);

  await montar();
  await esperarFormulario();
  escribirNombre("Nombre temporal");
  await act(async () => boton("Crear y editar en Qlik")?.click());
  await vi.waitFor(() =>
    expect(container.textContent).toContain("No se pudo crear el reporte"),
  );

  await montar({ abierto: false });
  await montar({ abierto: true });
  await esperarFormulario();

  expect(inputNombre().value).toBe("Copia de Base Ventas");
  expect(container.textContent).not.toContain("No se pudo crear el reporte");
});

test("al cambiar de tenant reinicia el formulario y consulta el nuevo entorno", async () => {
  api.obtenerPlantillasDataflowReporte
    .mockResolvedValueOnce([plantillaBase])
    .mockResolvedValueOnce([{ id: "base-2", nombre: "Base Clientes" }]);

  await montar();
  await esperarFormulario();
  escribirNombre("Nombre del entorno anterior");

  await montar({
    tenant: { id: "tenant-2", nombre: "Otra", host: "otra.qlikcloud.com" },
  });

  await vi.waitFor(() =>
    expect(inputNombre().value).toBe("Copia de Base Clientes"),
  );
  expect(api.obtenerPlantillasDataflowReporte).toHaveBeenCalledTimes(2);
});

test("muestra el host una sola vez cuando el nombre del tenant es su URL", async () => {
  await montar({
    tenant: {
      id: "tenant-qlik",
      nombre: "https://tenant.qlikcloud.com/",
      host: "tenant.qlikcloud.com",
    },
  });
  await esperarFormulario();

  const texto = container.textContent ?? "";
  expect(texto.match(/tenant\.qlikcloud\.com/g)).toHaveLength(1);
  expect(texto).not.toContain("https://");
});

test("oculta el selector y conserva el espacio heredado cuando la capacidad está deshabilitada", async () => {
  api.crearReporteDesdePlantilla.mockResolvedValue({
    id: "copia-1",
    nombre: "Copia de Base Ventas",
  });
  vi.spyOn(window, "open").mockReturnValue(null);

  await montar({ creacionEspacioHabilitada: false });
  await esperarFormulario();

  expect(container.querySelector("dialog")?.className).toContain(
    "overflow-visible",
  );
  expect(container.textContent).not.toContain("Espacio de destino");
  expect(container.textContent).toContain("espacio heredado de la plantilla");
  await act(async () => boton("Crear y editar en Qlik")?.click());
  await vi.waitFor(() =>
    expect(api.crearReporteDesdePlantilla).toHaveBeenCalledWith(
      expect.any(String),
      plantillaBase.id,
      undefined,
    ),
  );
});

test("usa Personal por defecto y permite crear en un espacio compartido", async () => {
  api.obtenerPlantillasDataflowReporte.mockResolvedValue([plantillaBase]);
  api.obtenerEspaciosReporte.mockResolvedValue([
    {
      id: "personal-1",
      nombre: "Personal",
      tipo: "personal",
      puedeCrear: true,
      puedeMover: true,
    },
    {
      id: "shared-1",
      nombre: "Operación comercial",
      tipo: "shared",
      puedeCrear: true,
      puedeMover: true,
    },
  ]);
  api.crearReporteDesdePlantilla.mockResolvedValue({
    id: "copia-1",
    nombre: "Copia de Base Ventas",
  });
  vi.spyOn(window, "open").mockReturnValue(ventanaProvisional() as never);

  await montar();
  await esperarFormulario();
  const selectorEspacio = [
    ...container.querySelectorAll<HTMLButtonElement>(
      '[aria-haspopup="dialog"]',
    ),
  ].at(-1);
  expect(selectorEspacio?.textContent).toContain("Personal");

  await act(async () => selectorEspacio?.click());
  await act(async () =>
    [...container.querySelectorAll("button")]
      .find((item) => item.textContent?.includes("Operación comercial"))
      ?.click(),
  );
  await act(async () => boton("Crear y editar en Qlik")?.click());
  expect(api.crearReporteDesdePlantilla).toHaveBeenCalledWith(
    "Copia de Base Ventas",
    "base-1",
    "shared-1",
  );
});

test("exige selección cuando hay varios espacios y ninguno es personal", async () => {
  api.obtenerPlantillasDataflowReporte.mockResolvedValue([plantillaBase]);
  api.obtenerEspaciosReporte.mockResolvedValue([
    {
      id: "shared-1",
      nombre: "Operación",
      tipo: "shared",
      puedeCrear: true,
      puedeMover: true,
    },
    {
      id: "shared-2",
      nombre: "Finanzas",
      tipo: "shared",
      puedeCrear: true,
      puedeMover: true,
    },
  ]);
  await montar();
  await esperarFormulario();
  expect(boton("Crear y editar en Qlik")?.hasAttribute("disabled")).toBe(true);
});

test("muestra error de espacios y ausencia de destinos", async () => {
  api.obtenerPlantillasDataflowReporte.mockResolvedValue([plantillaBase]);
  api.obtenerEspaciosReporte.mockRejectedValueOnce(
    new ErrorClienteApi("No disponible", 500, "ERROR"),
  );
  await montar();
  await vi.waitFor(() =>
    expect(container.textContent).toContain(
      "No se pudieron cargar los espacios",
    ),
  );
  expect(container.textContent).toContain("Reintentar");

  await act(async () => root.unmount());
  root = createRoot(container);
  client = nuevoCliente();
  api.obtenerEspaciosReporte.mockResolvedValueOnce([]);
  await montar();
  await vi.waitFor(() =>
    expect(container.textContent).toContain("No hay espacios disponibles"),
  );
});

test("advierte un nombre duplicado sin bloquear la creación", async () => {
  api.obtenerPlantillasDataflowReporte.mockResolvedValue([plantillaBase]);
  api.obtenerEspaciosReporte.mockResolvedValue([
    {
      id: "personal-1",
      nombre: "Personal",
      tipo: "personal",
      puedeCrear: true,
      puedeMover: true,
    },
  ]);
  await montar({
    nombresExistentes: ["Copia de Base Ventas"],
  });
  await esperarFormulario();
  expect(container.textContent).toContain(
    "Ya existe un reporte con este nombre",
  );
  expect(boton("Crear y editar en Qlik")?.hasAttribute("disabled")).toBe(false);
});

test("tras un 403 conserva los datos y bloquea un nuevo envío", async () => {
  api.obtenerPlantillasDataflowReporte.mockResolvedValue([plantillaBase]);
  api.obtenerEspaciosReporte.mockResolvedValue([
    {
      id: "personal-1",
      nombre: "Personal",
      tipo: "personal",
      puedeCrear: true,
      puedeMover: true,
    },
  ]);
  api.crearReporteDesdePlantilla.mockRejectedValue(
    new ErrorClienteApi("Sin permisos", 403, "FORBIDDEN", undefined, "REF-1"),
  );
  vi.spyOn(window, "open").mockReturnValue(null);
  await montar();
  await esperarFormulario();
  await act(async () => boton("Crear y editar en Qlik")?.click());
  await vi.waitFor(() =>
    expect(container.textContent).toContain(
      "No tienes permiso para crear reportes en este entorno",
    ),
  );
  expect(inputNombre().value).toBe("Copia de Base Ventas");
  expect(boton("Crear y editar en Qlik")?.hasAttribute("disabled")).toBe(true);
  expect(container.textContent).toContain("Se conservaron los datos");
});
