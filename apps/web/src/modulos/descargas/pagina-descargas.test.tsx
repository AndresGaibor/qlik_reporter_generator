import { VistaContext } from "@/app/contexto-vista";
import type { ResumenDescargaEjecucion } from "@qlik/contratos/descargas";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const router = vi.hoisted(() => ({
  search: {} as Record<string, unknown>,
  params: {} as Record<string, unknown>,
  navigate: vi.fn(),
}));
const notificaciones = vi.hoisted(() => ({
  mostrarExito: vi.fn(),
  mostrarError: vi.fn(),
}));
const api = vi.hoisted(() => ({
  obtenerSesion: vi.fn(),
  listarDescargas: vi.fn(),
  listarDescargasAdministracion: vi.fn(),
  listarPartesNormalizadas: vi.fn(),
  listarCarpetaUsuarioGcs: vi.fn(),
  listarCarpetasUsuariosGcs: vi.fn(),
  listarExploradorGcs: vi.fn(),
  firmarArchivoCarpetaUsuarioGcs: vi.fn(),
  firmarArchivoExploradorGcs: vi.fn(),
  eliminarArchivoCarpetaUsuarioGcs: vi.fn(),
  eliminarDirectorioCarpetaUsuarioGcs: vi.fn(),
  listarUsuariosCompartibles: vi.fn(),
  obtenerCompartidoDescarga: vi.fn(),
  guardarCompartidoDescarga: vi.fn(),
  urlCsvUnicoEjecucion: vi.fn((id: string) => `/api/descargas/${id}/csv`),
  urlZipEjecucion: vi.fn(
    (id: string, formato: "csv" | "xlsx" = "csv") =>
      `/api/descargas/${id}/zip${formato === "xlsx" ? "?formato=xlsx" : ""}`,
  ),
  urlZipCarpetaUsuarioGcs: vi.fn(
    (ruta = "") => `/api/descargas/carpeta/zip?ruta=${ruta}`,
  ),
  urlCsvParteCarpetaUsuarioGcs: vi.fn(
    (ruta: string, archivo: string) =>
      `/api/descargas/carpeta/csv?ruta=${ruta}&archivo=${archivo}`,
  ),
}));

vi.mock("@/modulos/descargas/api", () => api);
vi.mock("@/modulos/autenticacion/api", () => ({
  obtenerSesion: api.obtenerSesion,
}));
vi.mock("@/compartido/componentes/feedback/notificaciones", () => ({
  useNotificaciones: () => notificaciones,
}));
vi.mock("@/compartido/hooks/use-tenant-activo", () => ({
  useTenantActivo: () => ({
    tenant: {
      id: "tenant-1",
      host: "tenant.qlikcloud.com",
      nombre: "Producción",
      organizacionId: "org-1",
      organizacionNombre: "Org",
      esPrincipal: true,
    },
    tenants: [],
    haySesion: true,
    sinTenantsDisponibles: false,
  }),
}));
vi.mock("@tanstack/react-router", () => ({
  useSearch: () => router.search,
  useParams: () => router.params,
  useNavigate: () => router.navigate,
  Link: ({
    children,
    to,
  }: {
    children: React.ReactNode;
    to?: string;
  }) => <a href={typeof to === "string" ? to : "#"}>{children}</a>,
}));

import { PaginaAdministracionDescargas } from "./pagina-administracion-descargas";
import { PaginaDescargas } from "./pagina-descargas";

const usuarioId = "33333333-3333-4333-8333-333333333333";

function ejecucion(
  parcial: Partial<ResumenDescargaEjecucion>,
): ResumenDescargaEjecucion {
  return {
    id: "e-1",
    flujoIdQlik: "df-1",
    creadoPorUsuarioId: usuarioId,
    propietarioCorreo: "byron@empresa.com",
    reporteNombre: "Ventas propias",
    automatizacionIdQlik: "auto-1",
    estado: "completada",
    mensajeError: null,
    creadoEn: "2026-08-15T10:00:00Z",
    finalizadoEn: "2026-08-15T10:05:00Z",
    archivos: [],
    ...parcial,
  };
}

const propia = ejecucion({
  id: "e-1",
  flujoIdQlik: "df-1",
  reporteNombre: "Ventas propias",
  filasExportadas: "99999999999999999999",
  archivosExistentes: true,
  resultado: {
    estado: "disponible",
    partesDescarga: 2,
    tamanoBytes: "10485760",
  },
});
const compartida = ejecucion({
  id: "e-2",
  flujoIdQlik: "df-2",
  creadoPorUsuarioId: "44444444-4444-4444-8444-444444444444",
  propietarioCorreo: "ana@empresa.com",
  reporteNombre: "Compartido finanzas",
  archivosExistentes: true,
  resultado: {
    estado: "disponible",
    partesDescarga: 1,
    tamanoBytes: "2048",
  },
});
const sinPropietario = ejecucion({
  id: "e-3",
  flujoIdQlik: "df-3",
  creadoPorUsuarioId: null,
  propietarioCorreo: null,
  reporteNombre: "Histórico legado",
  estado: "detenida",
});

let root: Root | undefined;
let container: HTMLDivElement | undefined;

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  localStorage.clear();
  if (root) act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
  vi.clearAllMocks();
  vi.useRealTimers();
  router.search = {};
  router.params = {};
});

beforeEach(configurarApi);

function configurarApi() {
  for (const fn of Object.values(api)) fn.mockReset();
  api.urlZipEjecucion.mockImplementation(
    (id: string, formato: "csv" | "xlsx" = "csv", maximoRegistros?: number) => {
      const parametros = new URLSearchParams();
      if (formato === "xlsx") parametros.set("formato", "xlsx");
      if (maximoRegistros != null)
        parametros.set("maximoRegistros", String(maximoRegistros));
      const query = parametros.toString();
      return `/api/descargas/${id}/zip${query ? `?${query}` : ""}`;
    },
  );
  api.urlCsvUnicoEjecucion.mockImplementation(
    (id: string) => `/api/descargas/${id}/csv`,
  );
  api.urlZipCarpetaUsuarioGcs.mockImplementation(
    (ruta = "") => `/api/descargas/carpeta/zip?ruta=${ruta}`,
  );
  api.urlCsvParteCarpetaUsuarioGcs.mockImplementation(
    (ruta: string, archivo: string) =>
      `/api/descargas/carpeta/csv?ruta=${ruta}&archivo=${archivo}`,
  );
  api.obtenerSesion.mockResolvedValue({
    usuario: {
      id: usuarioId,
      nombre: "Byron",
      correo: "byron@empresa.com",
      avatarUrl: null,
    },
    tenantActivoId: "tenant-1",
    tenantsDisponibles: [],
    esSuperadmin: false,
    membresias: [],
  });
  api.listarDescargas.mockResolvedValue([propia, compartida, sinPropietario]);
  api.listarDescargasAdministracion.mockResolvedValue([]);
  api.listarPartesNormalizadas.mockResolvedValue({
    estado: "lista",
    filas: "99999999999999999999",
    partes: [
      {
        numero: 1,
        nombre: "parte-001.csv",
        tamano: 1_048_576,
        url: "/api/descargas/e-1/partes/1",
      },
      {
        numero: 2,
        nombre: "parte-002.csv",
        tamano: 2_097_152,
        url: "/api/descargas/e-1/partes/2",
      },
    ],
  });
  api.listarCarpetaUsuarioGcs.mockResolvedValue({
    bucket: "bkt",
    prefijoBase: "POCs/",
    ruta: "",
    carpetaUsuario: "byron",
    carpetas: [],
    archivos: [],
  });
  api.listarCarpetasUsuariosGcs.mockResolvedValue([]);
  api.listarExploradorGcs.mockResolvedValue({
    bucket: "bkt",
    prefijoBase: "POCs/",
    ruta: "",
    carpetas: [],
    archivos: [],
  });
  api.listarUsuariosCompartibles.mockResolvedValue([]);
  api.obtenerCompartidoDescarga.mockResolvedValue({
    todaOrganizacion: false,
    usuarios: [],
  });
  api.guardarCompartidoDescarga.mockResolvedValue({
    todaOrganizacion: false,
    usuarios: [],
  });
}

async function montar({
  search = {},
  params = {},
  vista = { esAdmin: false, modoUsuarioFinal: false },
}: {
  search?: Record<string, unknown>;
  params?: Record<string, unknown>;
  vista?: { esAdmin: boolean; modoUsuarioFinal: boolean };
} = {}) {
  router.search = search;
  router.params = params;
  const cliente = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () => {
    root?.render(
      <QueryClientProvider client={cliente}>
        <VistaContext.Provider value={vista}>
          <PaginaDescargas />
        </VistaContext.Provider>
      </QueryClientProvider>,
    );
  });
  await vi.waitFor(() => expect(container?.textContent).toContain("Descargas"));
  return { contenedor: container, cliente };
}

test("Mis reportes muestra solo ejecuciones propias y consulta la fuente de usuario", async () => {
  const { contenedor } = await montar();
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain("Ventas propias"),
  );
  expect(contenedor.textContent).not.toContain("Compartido finanzas");
  expect(contenedor.textContent).not.toContain("Histórico legado");
  expect(api.listarDescargas).toHaveBeenCalledOnce();
  expect(api.listarDescargasAdministracion).not.toHaveBeenCalled();
});

test("Compartidos conmigo solo muestra resultados ajenos y sin propietario", async () => {
  const { contenedor } = await montar({
    search: { vista: "compartidos" },
  });
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain("Compartido finanzas"),
  );
  expect(contenedor.textContent).not.toContain("Ventas propias");
  expect(contenedor.textContent).toContain(
    "Resultados sin propietario identificable",
  );
  expect(contenedor.textContent).toContain("Histórico legado");
  expect(api.listarDescargasAdministracion).not.toHaveBeenCalled();
});

test("las pestañas navegan mediante el router y respetan la URL", async () => {
  const { contenedor } = await montar();
  const compartidos = [...contenedor.querySelectorAll("button")].find(
    (boton) => boton.textContent === "Compartidas conmigo",
  );
  await act(async () =>
    compartidos?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  expect(router.navigate).toHaveBeenCalledWith({
    to: "/descargas",
    search: { vista: "compartidos" },
  });
});

test("el historial abre la ejecución exacta y ofrece seguimiento autorizado", async () => {
  const { contenedor } = await montar({
    search: { vista: "reportes", reporte: "df-1" },
  });
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain("Ventas propias"),
  );
  const verArchivos = [...contenedor.querySelectorAll("button")].find((boton) =>
    boton.textContent?.includes("Ver archivos"),
  );
  await act(async () =>
    verArchivos?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  expect(router.navigate).toHaveBeenCalledWith({
    to: "/descargas/ejecuciones/$ejecucionId",
    params: { ejecucionId: "e-1" },
  });
});

test("el detalle canónico carga partes normalizadas y conserva enteros grandes", async () => {
  const { contenedor } = await montar({
    params: { ejecucionId: "e-1" },
  });
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain("Parte 1 de 2"),
  );
  expect(api.listarPartesNormalizadas).toHaveBeenCalledWith("e-1");
  expect(contenedor.textContent).toContain("99.999.999.999.999.999.999");
  expect(contenedor.querySelector('a[href*="maximoRegistros"]')).toBeTruthy();
  expect(contenedor.textContent).toContain("Descargar resultados");
  expect(contenedor.textContent).toContain("Configurar descarga");
  expect(contenedor.textContent).toContain("archivos");
  expect(contenedor.textContent).not.toContain("Descargar todo (.zip)");
  expect(contenedor.textContent).toContain("Volver al reporte");
});

test("un resultado compartido no ofrece volver al Dataflow original", async () => {
  const { contenedor } = await montar({
    params: { ejecucionId: "e-2" },
  });
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain("Compartido finanzas"),
  );
  expect(contenedor.textContent).not.toContain("Volver al reporte");
  expect(contenedor.textContent).not.toContain("Compartir");
});

test("el historial compartido no ofrece seguimiento sin acceso al Dataflow", async () => {
  const { contenedor } = await montar({
    search: { vista: "compartidos", reporte: "df-2" },
  });
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain("Compartido finanzas"),
  );
  expect(contenedor.textContent).toContain("Ver archivos");
  expect(contenedor.textContent).not.toContain("Seguimiento");
  expect(contenedor.textContent).not.toContain("Ver progreso");
});

test("el detalle de una ejecución activa no ofrece archivos ni consulta partes", async () => {
  api.listarDescargas.mockResolvedValueOnce([
    ejecucion({
      id: "e-active",
      flujoIdQlik: "df-active",
      reporteNombre: "En proceso",
      estado: "iniciada",
      resultado: {
        estado: "pendiente",
        partesDescarga: null,
        tamanoBytes: null,
      },
    }),
  ]);
  const { contenedor } = await montar({
    params: { ejecucionId: "e-active" },
  });
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain("Procesando datos"),
  );
  expect(contenedor.textContent).not.toContain("Descargar todo (.zip)");
  expect(api.listarPartesNormalizadas).not.toHaveBeenCalled();
});

test("mantiene el polling de partes mientras permanece preparando y lo detiene al listar", async () => {
  vi.useFakeTimers();
  let llamadas = 0;
  api.listarPartesNormalizadas.mockImplementation(async () => {
    llamadas += 1;
    return llamadas < 3
      ? { estado: "preparando", filas: null, partes: [] }
      : {
          estado: "lista",
          filas: "10",
          partes: [
            {
              numero: 1,
              nombre: "parte-001.csv",
              tamano: 100,
              url: "/api/descargas/e-1/partes/1",
            },
          ],
        };
  });
  const { contenedor } = await montar({
    params: { ejecucionId: "e-1" },
  });
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain(
      "Preparando archivos para descarga",
    ),
  );
  expect(
    contenedor.querySelector('a[href="/api/descargas/e-1/zip"]'),
  ).toBeTruthy();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(2_100);
  });
  await vi.waitFor(() => expect(llamadas).toBeGreaterThanOrEqual(2));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(2_100);
  });
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain("parte-001.csv"),
  );
  const llamadasFinales = llamadas;
  await act(async () => {
    await vi.advanceTimersByTimeAsync(6_000);
  });
  expect(llamadas).toBe(llamadasFinales);
});

test("el explorador carga la carpeta privada solo al abrir su pestaña", async () => {
  await montar({ search: { vista: "explorador" } });
  await vi.waitFor(() =>
    expect(api.listarCarpetaUsuarioGcs).toHaveBeenCalledWith(""),
  );
  expect(api.listarExploradorGcs).not.toHaveBeenCalled();
  expect(api.listarCarpetasUsuariosGcs).not.toHaveBeenCalled();
});

test("el explorador administrativo solo carga almacenamiento de la organización al elegirlo", async () => {
  await montar({
    search: { vista: "explorador", ambito: "organizacion" },
    vista: { esAdmin: true, modoUsuarioFinal: false },
  });
  await vi.waitFor(() =>
    expect(api.listarExploradorGcs).toHaveBeenCalledWith(""),
  );
  expect(api.listarCarpetasUsuariosGcs).toHaveBeenCalled();
  expect(api.listarCarpetaUsuarioGcs).not.toHaveBeenCalled();
});

test("una URL antigua con carpeta abre el explorador y conserva la ruta", async () => {
  await montar({ search: { carpeta: "test-bq-sftp/" } });
  await vi.waitFor(() =>
    expect(api.listarCarpetaUsuarioGcs).toHaveBeenCalledWith("test-bq-sftp/"),
  );
});

test("el modo usuario final oculta la administración aunque sea admin", async () => {
  const { contenedor } = await montar({
    vista: { esAdmin: true, modoUsuarioFinal: true },
  });
  expect(contenedor.textContent).not.toContain("Administrar descargas");
});

test("compartir exige confirmación explícita para toda la organización", async () => {
  const { contenedor } = await montar({
    search: { vista: "reportes", reporte: "df-1" },
    vista: { esAdmin: false, modoUsuarioFinal: false },
  });
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain("Ventas propias"),
  );
  const compartir = [...contenedor.querySelectorAll("button")].find((boton) =>
    boton.textContent?.includes("Compartir"),
  );
  await act(async () =>
    compartir?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain("Acceso general"),
  );

  const radios = contenedor.querySelectorAll<HTMLInputElement>(
    'input[type="radio"]',
  );
  expect(radios).toHaveLength(2);
  await act(async () =>
    radios[1].dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );

  const guardar = [...contenedor.querySelectorAll("button")].find(
    (boton) => boton.textContent === "Guardar cambios",
  );
  await act(async () =>
    guardar?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain(
      "¿Compartir con toda la organización?",
    ),
  );
  expect(api.guardarCompartidoDescarga).not.toHaveBeenCalled();

  const confirmar = [...contenedor.querySelectorAll("button")].find(
    (boton) => boton.textContent === "Compartir y guardar",
  );
  await act(async () =>
    confirmar?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  await vi.waitFor(() =>
    expect(api.guardarCompartidoDescarga).toHaveBeenCalledWith("e-1", {
      todaOrganizacion: true,
      usuarios: [],
    }),
  );
});

async function cambiarEntrada(
  elemento: HTMLInputElement | HTMLSelectElement,
  valor: string,
) {
  const prototipo =
    elemento instanceof HTMLSelectElement
      ? HTMLSelectElement.prototype
      : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(prototipo, "value");
  await act(async () => {
    descriptor?.set?.call(elemento, valor);
    elemento.dispatchEvent(new Event("input", { bubbles: true }));
    elemento.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

function clic(elemento: Element | null | undefined) {
  return act(async () => {
    elemento?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

test("CSV no habla de Excel y Excel conserva su límite", async () => {
  const { contenedor } = await montar({ params: { ejecucionId: "e-1" } });
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain("Descargar resultados"),
  );
  expect(contenedor.textContent).not.toContain(
    "supera el límite de una hoja de Excel",
  );
  expect(contenedor.textContent).not.toContain(
    "Máximo permitido: 1.048.575 registros",
  );

  await clic(
    [...contenedor.querySelectorAll("button")].find(
      (boton) => boton.textContent === "Configurar descarga",
    ),
  );
  await vi.waitFor(() => expect(contenedor.textContent).toContain("Aplicar"));
  await clic(
    contenedor.querySelector('input[name="formato-descarga"][value="xlsx"]'),
  );
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain(
      "Este reporte necesita varios archivos Excel",
    ),
  );
  const unico = contenedor.querySelector<HTMLInputElement>(
    'input[name="distribucion-descarga"][value="unico"]',
  );
  expect(unico?.disabled).toBe(true);

  const maximo =
    contenedor.querySelector<HTMLInputElement>("#maximo-registros");
  await cambiarEntrada(maximo as HTMLInputElement, "2000000");
  await vi.waitFor(() =>
    expect(maximo?.getAttribute("aria-invalid")).toBe("true"),
  );

  await clic(
    contenedor.querySelector('input[name="formato-descarga"][value="csv"]'),
  );
  await vi.waitFor(() =>
    expect(contenedor.textContent).not.toContain(
      "Este reporte necesita varios archivos Excel",
    ),
  );
  expect(contenedor.textContent).not.toContain(
    "supera el límite de una hoja de Excel",
  );
});

test("preferencias muestran solo el formato seleccionado y conservan ambos", async () => {
  const { contenedor } = await montar();
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain("Ventas propias"),
  );
  const abrir = [...contenedor.querySelectorAll("button")].find(
    (boton) => boton.textContent === "Preferencias",
  );
  await clic(abrir);
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain("Máximo de registros por archivo"),
  );

  expect(contenedor.querySelector("#pref-configuracion")).toBeNull();
  expect(contenedor.textContent).toContain("CSV (.csv)");
  expect(contenedor.textContent).toContain("Excel (.xlsx)");
  expect(
    contenedor.querySelector<HTMLInputElement>(
      'input[name="pref-formato"][value="csv"]',
    )?.checked,
  ).toBe(true);

  const maximo = () =>
    contenedor.querySelector<HTMLInputElement>("#pref-maximo");
  await cambiarEntrada(maximo() as HTMLInputElement, "3000000");

  await clic(
    contenedor.querySelector('input[name="pref-formato"][value="xlsx"]'),
  );
  await vi.waitFor(() => expect(maximo()?.value).toBe("1000000"));
  await cambiarEntrada(maximo() as HTMLInputElement, "500000");

  await clic(
    contenedor.querySelector('input[name="pref-formato"][value="csv"]'),
  );
  await vi.waitFor(() => expect(maximo()?.value).toBe("3000000"));
  await clic(
    contenedor.querySelector('input[name="pref-formato"][value="xlsx"]'),
  );
  await vi.waitFor(() => expect(maximo()?.value).toBe("500000"));

  await clic(
    contenedor.querySelector('input[name="pref-formato"][value="csv"]'),
  );
  await cambiarEntrada(maximo() as HTMLInputElement, "0");
  await clic(
    contenedor.querySelector('input[name="pref-formato"][value="xlsx"]'),
  );
  const guardar = [...contenedor.querySelectorAll("button")].find(
    (boton) => boton.textContent === "Guardar cambios",
  );
  expect((guardar as HTMLButtonElement).disabled).toBe(false);
  await clic(guardar);
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain("Preferencias guardadas."),
  );
  expect(
    JSON.parse(localStorage.getItem("qlik.descargas.preferencias.v1") ?? "{}"),
  ).toMatchObject({
    formato: "xlsx",
    maximoCsv: 3_000_000,
    maximoExcel: 500_000,
  });
});

test("los resultados incompletos se advierten antes de descargar", async () => {
  api.listarDescargas.mockResolvedValueOnce([
    ejecucion({
      id: "e-parcial",
      flujoIdQlik: "df-parcial",
      reporteNombre: "Ventas parciales",
      estado: "completada",
      resultado: {
        estado: "error_parcial",
        partesDescarga: 1,
        filasExportadas: "10",
        tamanoBytes: "1024",
      },
    }),
  ]);
  const { contenedor } = await montar({
    params: { ejecucionId: "e-parcial" },
  });
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain("Resultados incompletos"),
  );
  expect(contenedor.textContent).not.toContain("Completada");
  const texto = contenedor.textContent ?? "";
  expect(texto.indexOf("Resultados incompletos")).toBeLessThan(
    texto.indexOf("Descargar resultados"),
  );
  expect(texto).toContain("Descargar resultados disponibles");
  expect(texto).toContain("Registros disponibles: sin confirmar");
  expect(texto).toContain("Varios archivos");
  expect(texto).not.toContain("CSV · 2 archivos");
  expect(texto).not.toContain("Excel · 2 archivos");
});

test("una ejecución fallida no ofrece resultados ni acciones inútiles", async () => {
  api.listarDescargas.mockResolvedValueOnce([
    ejecucion({
      id: "e-error",
      flujoIdQlik: "df-error",
      reporteNombre: "Ventas fallidas",
      estado: "error",
      resultado: null,
      mensajeError:
        "BigQuery rechazó la consulta: invalid reference to table ventas",
    }),
  ]);
  const { contenedor } = await montar({ params: { ejecucionId: "e-error" } });
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain("No se pudo completar el reporte"),
  );
  expect(contenedor.textContent).toContain(
    "La consulta contiene una referencia que no es válida.",
  );
  expect(contenedor.textContent).not.toContain("BigQuery rechazó");
  expect(contenedor.textContent).not.toContain("Compartir resultados");
  expect(contenedor.textContent).not.toContain("Descargar resultados");
  const volver = [...contenedor.querySelectorAll("button")].filter(
    (boton) => boton.textContent === "Volver al reporte",
  );
  expect(volver).toHaveLength(1);
});

test("las pestañas responden al teclado", async () => {
  const { contenedor } = await montar();
  const tab = [...contenedor.querySelectorAll("button")].find(
    (boton) =>
      boton.getAttribute("role") === "tab" &&
      boton.textContent === "Mis ejecuciones",
  );
  await act(async () => {
    tab?.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
    );
  });
  expect(router.navigate).toHaveBeenCalledWith({
    to: "/descargas",
    search: { vista: "compartidos" },
  });
});

test("aplicar y guardar configuración actualizan la descarga sin iniciarla", async () => {
  const { contenedor } = await montar({ params: { ejecucionId: "e-1" } });
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain("Configurar descarga"),
  );

  await clic(
    [...contenedor.querySelectorAll("button")].find(
      (boton) => boton.textContent === "Configurar descarga",
    ),
  );
  await clic(
    contenedor.querySelector(
      'input[name="distribucion-descarga"][value="unico"]',
    ),
  );
  await clic(
    [...contenedor.querySelectorAll("button")].find(
      (boton) => boton.textContent === "Aplicar",
    ),
  );
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain("Un solo archivo"),
  );
  expect(
    contenedor.querySelector('a[href="/api/descargas/e-1/csv"]'),
  ).toBeTruthy();

  await clic(
    [...contenedor.querySelectorAll("button")].find(
      (boton) => boton.textContent === "Configurar descarga",
    ),
  );
  await clic(
    contenedor.querySelector(
      'input[name="distribucion-descarga"][value="dividir"]',
    ),
  );
  await cambiarEntrada(
    contenedor.querySelector("#maximo-registros") as HTMLInputElement,
    "500000",
  );
  await clic(
    [...contenedor.querySelectorAll("button")].find(
      (boton) => boton.textContent === "Cancelar",
    ),
  );
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain("Un solo archivo"),
  );

  await clic(
    [...contenedor.querySelectorAll("button")].find(
      (boton) => boton.textContent === "Configurar descarga",
    ),
  );
  await clic(
    contenedor.querySelector('input[name="formato-descarga"][value="xlsx"]'),
  );
  const casilla = contenedor.querySelector<HTMLInputElement>(
    'input[type="checkbox"]',
  );
  expect(casilla?.checked).toBe(false);
  await clic(casilla);
  await clic(
    [...contenedor.querySelectorAll("button")].find(
      (boton) => boton.textContent === "Aplicar",
    ),
  );
  await vi.waitFor(() =>
    expect(
      JSON.parse(
        localStorage.getItem("qlik.descargas.preferencias.v1") ?? "{}",
      ),
    ).toMatchObject({ formato: "xlsx" }),
  );
  expect(
    contenedor.querySelector(
      'a[href*="/api/descargas/e-1/zip"][href*="formato=xlsx"]',
    ),
  ).toBeTruthy();
});

test("el feedback de solicitud de descarga es temporal", async () => {
  const { contenedor } = await montar({ params: { ejecucionId: "e-1" } });
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain("Descargar resultados"),
  );
  vi.useFakeTimers();
  const enlace = contenedor.querySelector<HTMLAnchorElement>(
    'a[href*="/api/descargas/e-1/"]',
  );
  await act(async () => {
    enlace?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  expect(contenedor.textContent).toContain("Descarga solicitada.");
  await act(async () => {
    await vi.advanceTimersByTimeAsync(4_100);
  });
  expect(contenedor.textContent).not.toContain("Descarga solicitada.");
  vi.useRealTimers();
});

async function montarAdministracion(datos: ResumenDescargaEjecucion[]) {
  router.search = {};
  router.params = {};
  api.listarDescargasAdministracion.mockResolvedValue(datos);
  const cliente = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () => {
    root?.render(
      <QueryClientProvider client={cliente}>
        <VistaContext.Provider
          value={{ esAdmin: true, modoUsuarioFinal: false }}
        >
          <PaginaAdministracionDescargas />
        </VistaContext.Provider>
      </QueryClientProvider>,
    );
  });
  await vi.waitFor(() =>
    expect(container?.textContent).toContain("Administración de descargas"),
  );
  return container;
}

test("administración muestra una tabla con acciones según el estado", async () => {
  const contenedor = await montarAdministracion([
    ejecucion({
      id: "a-1",
      reporteNombre: "Reporte disponible",
      estado: "completada",
      archivosExistentes: true,
      resultado: { estado: "disponible" },
    }),
    ejecucion({
      id: "a-2",
      reporteNombre: "Reporte activo",
      estado: "iniciada",
      resultado: undefined,
    }),
    ejecucion({
      id: "a-3",
      reporteNombre: "Reporte fallido",
      estado: "error",
      resultado: { estado: "sin_archivos" },
    }),
  ]);
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain("Reporte disponible"),
  );
  expect(contenedor.textContent).toContain("Procesando datos");
  expect(contenedor.textContent).toContain("Fallida");
  expect(contenedor.textContent).toContain("Ver archivos");
  expect(contenedor.textContent).toContain("Ver progreso");
  expect(contenedor.textContent).toContain("Ver detalle");
  expect(contenedor.querySelectorAll("tbody tr")).toHaveLength(3);
});

test("administración filtra por reporte y conserva el estado de filtros", async () => {
  const contenedor = await montarAdministracion([
    ejecucion({
      id: "a-1",
      reporteNombre: "Cartera de clientes",
      estado: "completada",
      archivosExistentes: true,
      resultado: { estado: "disponible" },
    }),
    ejecucion({
      id: "a-2",
      reporteNombre: "Ventas por producto",
      estado: "error",
      resultado: { estado: "sin_archivos" },
    }),
  ]);
  const input = contenedor.querySelector<HTMLInputElement>(
    'input[type="search"]',
  );
  if (!input) throw new Error("No se encontró el buscador");
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set;
  await act(async () => {
    setter?.call(input, "cartera");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain("1–1 de 1 ejecuciones"),
  );
  expect(contenedor.textContent).not.toContain("Ventas por producto");
  expect(router.navigate).toHaveBeenCalled();
});

test("administración pagina de 25 en 25 y conserva el total cargado", async () => {
  const datos = Array.from({ length: 30 }, (_, indice) =>
    ejecucion({
      id: `0000000${indice}-1111-4111-8111-00000000000${indice}`,
      reporteNombre: `Reporte ${indice + 1}`,
      creadoEn: `2026-12-${String((indice % 9) + 1).padStart(2, "0")}T10:00:00.000Z`,
      estado: "completada",
      archivosExistentes: true,
      resultado: { estado: "disponible" },
    }),
  );
  const contenedor = await montarAdministracion(datos);
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain("1–25 de 30 ejecuciones"),
  );
  await act(async () => {
    [...contenedor.querySelectorAll("button")]
      .find((boton) => boton.textContent === "Siguiente")
      ?.click();
  });
  await vi.waitFor(() =>
    expect(contenedor.textContent).toContain("26–30 de 30 ejecuciones"),
  );
  expect(contenedor.querySelectorAll("tbody tr")).toHaveLength(5);
});
