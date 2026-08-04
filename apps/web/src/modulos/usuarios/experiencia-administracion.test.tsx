import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const datosPorConsulta = new Map<string, unknown>();
const invalidar = vi.fn();

vi.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => ({
    isLoading: false,
    isError: false,
    data: datosPorConsulta.get(String(queryKey[0])),
    error: null,
    refetch: vi.fn(),
  }),
  useMutation: () => ({ mutate: vi.fn(), isPending: false }),
  useQueryClient: () => ({ invalidateQueries: invalidar }),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/compartido/componentes/feedback/notificaciones", () => ({
  useNotificaciones: () => ({ mostrarError: vi.fn(), mostrarExito: vi.fn() }),
}));

import { PaginaCatalogo } from "../catalogo/pagina-catalogo";
import { PaginaConfiguracion } from "../setup/pagina-configuracion";
import { validarLimitesCosto } from "../setup/validar-limites-costo";
import { PaginaUniversos } from "../universos/pagina-universos";
import { PaginaUsuarios } from "./pagina-usuarios";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | undefined;
let container: HTMLDivElement | undefined;

beforeEach(() => {
  datosPorConsulta.clear();
  invalidar.mockClear();
});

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

test("catálogo vacío explica cómo comenzar y ofrece sincronización", () => {
  datosPorConsulta.set("catalogo-admin", []);
  datosPorConsulta.set("catalogo-origenes", [
    {
      identificador: "p.d.ventas",
      proyectoId: "p",
      dataset: "d",
      datasetNombre: "Datos",
      tabla: "ventas",
    },
  ]);
  const vista = montar(<PaginaCatalogo />);
  expect(vista.querySelector("[data-estado-vacio]")).not.toBeNull();
  expect(vista.textContent).toContain("Sincronizar seleccionadas");
  expect(vista.textContent).toContain("Google Cloud");
  expect(vista.textContent).toContain("p.d.ventas");
});

test("universos explican la dependencia cuando no hay tablas publicadas", () => {
  datosPorConsulta.set("universos", []);
  datosPorConsulta.set("catalogo-admin", []);
  const vista = montar(<PaginaUniversos />);
  expect(vista.textContent).toContain("Primero publica una tabla");
  expect(vista.textContent).toContain("Ir al catálogo");
});

test("usuarios vacíos orientan a crear la primera cuenta", () => {
  datosPorConsulta.set("usuarios", []);
  datosPorConsulta.set("catalogo-admin", []);
  datosPorConsulta.set("universos", []);
  const vista = montar(<PaginaUsuarios />);
  expect(vista.querySelector("[data-estado-vacio]")).not.toBeNull();
  expect(vista.textContent).toContain("Todavía no hay personas con acceso");
  expect(vista.textContent).toContain("Crear y enviar activación");
});

test("configuración valida límites antes de enviar", () => {
  expect(validarLimitesCosto(10, 5).mensual).toContain("menor");
  expect(validarLimitesCosto(-1, 20).ejecucion).toContain("cero");
  expect(validarLimitesCosto(10, 100)).toEqual({});
});

test("configuración prioriza fuentes, servicios y límites sin banners decorativos", () => {
  datosPorConsulta.set("configuracion-admin", {
    proyectoId: "proyecto-reportes",
    dataset: "reportes_operativos",
    bucket: "reportes-privados",
    smtpHost: "smtp.example.test",
    smtpPuerto: 587,
    smtpTls: true,
    smtpUsuario: "reportes@example.test",
    smtpRemitente: "reportes@example.test",
    limiteEjecucionDolares: 10,
    limiteMensualDolares: 100,
  });
  const vista = montar(<PaginaConfiguracion />);
  const texto = vista.textContent ?? "";
  expect(texto.indexOf("Servicios")).toBeLessThan(
    texto.indexOf("Fuentes de datos"),
  );
  expect(texto.indexOf("Fuentes de datos")).toBeLessThan(
    texto.indexOf("Límites de consumo"),
  );
  expect(texto).not.toContain(
    "Habilita los datasets que podrán incorporarse al catálogo",
  );
  expect(texto).not.toContain(
    "Añadir uno no modifica ni elimina los anteriores",
  );
  expect(texto).not.toContain(
    "Conexiones utilizadas para generar reportes y enviar notificaciones",
  );
  expect(texto).not.toContain(
    "Antes de iniciar un reporte, el sistema comprueba automáticamente",
  );
  expect(texto).not.toContain("Credenciales protegidas");
  expect(texto).not.toContain("Protección activa");
});

test("configuración permite entrar en edición con controles explicados", () => {
  datosPorConsulta.set("configuracion-admin", {
    proyectoId: "proyecto-reportes",
    dataset: "reportes_operativos",
    bucket: "reportes-privados",
    smtpHost: "smtp.example.test",
    smtpPuerto: 587,
    smtpTls: true,
    smtpUsuario: "reportes@example.test",
    smtpRemitente: "reportes@example.test",
    limiteEjecucionDolares: 10,
    limiteMensualDolares: 100,
  });
  const vista = montar(<PaginaConfiguracion />);
  const editar = [...vista.querySelectorAll("button")].find((boton) =>
    boton.textContent?.includes("Editar configuración"),
  );
  act(() => editar?.click());
  expect(vista.querySelector('textarea[name="googleJson"]')).not.toBeNull();
  expect(vista.querySelector('input[name="dataset"]')).toBeNull();
  expect(vista.textContent).toContain("Cargar archivo .json");
  expect(
    vista
      .querySelector<HTMLInputElement>('input[name="smtpContrasena"]')
      ?.getAttribute("placeholder"),
  ).toBe("Dejar en blanco para no modificar");
});

test("catálogo orienta cuando BigQuery no devuelve tablas", () => {
  datosPorConsulta.set("catalogo-admin", []);
  datosPorConsulta.set("catalogo-origenes", []);
  const vista = montar(<PaginaCatalogo />);
  expect(vista.textContent).toContain(
    "No hay tablas disponibles en el dataset",
  );
  expect(vista.textContent).toContain("Revisa el dataset configurado");
});

test("catálogo permite buscar y seleccionar tablas visibles", () => {
  datosPorConsulta.set("catalogo-admin", []);
  datosPorConsulta.set("catalogo-origenes", [
    {
      identificador: "p.d.ventas",
      proyectoId: "p",
      dataset: "d",
      datasetNombre: "Datos",
      tabla: "ventas",
    },
    {
      identificador: "p.d.clientes",
      proyectoId: "p",
      dataset: "d",
      datasetNombre: "Datos",
      tabla: "clientes",
    },
  ]);
  const vista = montar(<PaginaCatalogo />);
  const seleccionar = [...vista.querySelectorAll("button")].find((boton) =>
    boton.textContent?.includes("Seleccionar visibles"),
  );
  act(() => seleccionar?.click());
  expect(vista.textContent).toContain("2 tablas seleccionadas");
  expect(
    vista.querySelector<HTMLInputElement>(
      'input[placeholder="Buscar en BigQuery"]',
    ),
  ).not.toBeNull();
});
