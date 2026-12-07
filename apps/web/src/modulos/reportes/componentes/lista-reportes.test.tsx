import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { ListaReportes } from "./lista-reportes";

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

test("muestra nombre y enlace del Dataflow como reporte", () => {
  const reporte = {
    id: "11111111-1111-4111-8111-111111111111",
    nombre: "Reporte Ventas",
    espacioId: "sp-1",
    espacioNombre: "Ventas",
    creadoPorNombre: "Andrés Gaibor",
    modificadoEn: "2026-08-18T12:00:00Z",
  };
  expect(
    ListaReportes({
      reportes: [reporte],
      idEjecutando: null,
      onEjecutar: () => {},
      hayFiltros: false,
    }),
  ).toBeTruthy();
  const html = renderToStaticMarkup(
    ListaReportes({
      reportes: [reporte],
      idEjecutando: null,
      onEjecutar: () => {},
      hayFiltros: false,
    }),
  );
  expect(html).toContain("Creado por");
  expect(html).toContain("Andrés Gaibor");
});

test("muestra la última ejecución como la actividad que explica el orden", () => {
  const html = renderToStaticMarkup(
    ListaReportes({
      reportes: [
        {
          id: "22222222-2222-4222-8222-222222222222",
          nombre: "Ventas",
          espacioId: "sp-1",
          espacioNombre: "Comercial",
          creadoEn: "2026-08-17T09:00:00Z",
          modificadoEn: "2026-08-18T15:41:58Z",
          ultimaEjecucionEn: "2026-08-20T15:31:00Z",
        },
      ],
      idEjecutando: null,
      onEjecutar: () => {},
      hayFiltros: false,
    }),
  );
  expect(html).toContain("Última actividad");
  expect(html).toContain("Inicio de ejecución");
  expect(html).toContain("20 ago 2026");
  expect(html).not.toContain("18 ago 2026");
  expect(html).toContain("Ejecutar");
  expect(html).not.toContain("Ejecutar reporte");
});

test("usa la fecha de creación cuando el reporte nunca se ha ejecutado", () => {
  const html = renderToStaticMarkup(
    ListaReportes({
      reportes: [
        {
          id: "33333333-3333-4333-8333-333333333333",
          nombre: "Nuevo reporte",
          espacioId: "sp-1",
          espacioNombre: "Comercial",
          creadoEn: "2026-08-19T10:05:00Z",
          modificadoEn: "2026-08-20T12:00:00Z",
          ultimaEjecucionEn: null,
        },
      ],
      idEjecutando: null,
      onEjecutar: () => {},
      hayFiltros: false,
    }),
  );
  expect(html).toContain("Creación");
  expect(html).toContain("19 ago 2026");
  expect(html).not.toContain("20 ago 2026");
});

test("identifica visualmente un Dataflow compartido", () => {
  const html = renderToStaticMarkup(
    ListaReportes({
      reportes: [
        {
          id: "44444444-4444-4444-8444-444444444444",
          nombre: "Inventario compartido",
          espacioId: "sp-1",
          espacioNombre: "Comercial",
          modificadoEn: null,
          compartidoConmigo: true,
        },
      ],
      idEjecutando: null,
      onEjecutar: () => {},
      hayFiltros: false,
    }),
  );
  expect(html).toContain("Compartido contigo");
});

test("organiza las acciones secundarias en un menú accesible", () => {
  const html = renderToStaticMarkup(
    ListaReportes({
      reportes: [
        {
          id: "55555555-5555-4555-8555-555555555555",
          nombre: "Ventas",
          espacioId: "sp-1",
          espacioNombre: "Corp. Favorita",
          modificadoEn: "2026-09-09T13:49:00Z",
        },
      ],
      idEjecutando: null,
      onEjecutar: () => {},
      onCompartir: () => {},
      hayFiltros: false,
    }),
  );

  expect(html).toContain("<table");
  expect(html).toContain("<caption");
  expect(html).toContain('scope="col"');
  expect(html).toContain('aria-sort="descending"');
  expect(html).toContain("Acciones de Ventas");
  expect(html).toContain("Ejecutar");
  expect(html).not.toContain("Ver detalles</a>");
});

function htmlDe(
  reporte: Record<string, unknown>,
  props: Partial<Parameters<typeof ListaReportes>[0]> = {},
) {
  return renderToStaticMarkup(
    ListaReportes({
      reportes: [
        {
          id: "77777777-7777-4777-8777-777777777777",
          nombre: "Reporte",
          espacioId: "sp-1",
          espacioNombre: "Comercial",
          ...reporte,
        },
      ],
      idEjecutando: null,
      onEjecutar: () => {},
      hayFiltros: false,
      ...props,
    } as Parameters<typeof ListaReportes>[0]),
  );
}

test("muestra la actividad cronológicamente más reciente con su tipo", () => {
  const html = htmlDe({
    creadoEn: "2026-07-01T10:00:00Z",
    modificadoEn: "2026-08-20T10:00:00Z",
    ultimaEjecucionEn: "2026-08-10T10:00:00Z",
  });
  expect(html).toContain("20 ago 2026");
  expect(html).toContain("Modificación");
  expect(html).not.toContain("10 ago 2026");
});

test("no duplica el mensaje cuando no hay actividad", () => {
  const html = htmlDe({
    creadoEn: null,
    modificadoEn: null,
    ultimaEjecucionEn: null,
  });
  expect(html.match(/Sin actividad/g)).toHaveLength(1);
  expect(html).not.toContain("Sin ejecuciones");
});

test("prioriza el inicio de ejecución cuando coincide con la modificación", () => {
  const html = htmlDe({
    creadoEn: "2026-07-01T10:00:00Z",
    modificadoEn: "2026-08-20T10:00:00Z",
    ultimaEjecucionEn: "2026-08-20T10:00:00Z",
  });
  expect(html).toContain("Inicio de ejecución");
  expect(html).not.toContain("Modificación");
});

test("ignora fechas inválidas y mantiene la actividad válida", () => {
  expect(
    htmlDe({
      creadoEn: "no-es-fecha",
      modificadoEn: "2026-13-40T00:00:00Z",
      ultimaEjecucionEn: null,
    }),
  ).toContain("Sin actividad");
  expect(
    htmlDe({
      creadoEn: "2026-07-01T10:00:00Z",
      modificadoEn: "2026-13-40T00:00:00Z",
      ultimaEjecucionEn: null,
    }),
  ).toContain("1 jul 2026");
});

test("el nombre es un enlace neutro, sin subrayado ni verde de marca", () => {
  const enlace = /<a[^>]*href="\/reportes\/[^"]*"[^>]*>/.exec(htmlDe({}))?.[0];
  expect(enlace).toContain("font-medium text-ink-700");
  expect(enlace).not.toContain("underline");
  expect(enlace).not.toContain("text-brand");
});

test("abre el detalle desde la fila y aísla las acciones", async () => {
  const asignar = vi
    .spyOn(window.location, "assign")
    .mockImplementation(() => undefined);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  const onEjecutar = vi.fn();
  act(() =>
    root?.render(
      <ListaReportes
        reportes={[
          {
            id: "88888888-8888-4888-8888-888888888888",
            nombre: "Ventas",
            espacioId: "sp-1",
            espacioNombre: "Comercial",
            modificadoEn: "2026-09-09T13:49:00Z",
          },
        ]}
        idEjecutando={null}
        onEjecutar={onEjecutar}
        hayFiltros={false}
      />,
    ),
  );

  const fila = container.querySelector("tr");
  act(() => fila?.click());
  expect(asignar).toHaveBeenCalledWith(
    "/reportes/88888888-8888-4888-8888-888888888888",
  );

  asignar.mockClear();
  const ejecutar = [...container.querySelectorAll("button")].find((boton) =>
    boton.textContent?.includes("Ejecutar"),
  );
  act(() => ejecutar?.click());
  expect(onEjecutar).toHaveBeenCalledOnce();
  expect(asignar).not.toHaveBeenCalled();

  const seleccion = vi.spyOn(window, "getSelection").mockReturnValue({
    toString: () => "texto seleccionado",
  } as unknown as Selection);
  const celda = container.querySelector("td[data-etiqueta='Espacio']");
  act(() => celda?.click());
  expect(asignar).not.toHaveBeenCalled();

  seleccion.mockRestore();
  asignar.mockRestore();
});

test("abre el menú de acciones, navega con el teclado, cierra con Escape y devuelve el foco", async () => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() =>
    root?.render(
      <ListaReportes
        reportes={[
          {
            id: "66666666-6666-4666-8666-666666666666",
            nombre: "Ventas",
            espacioId: "sp-1",
            espacioNombre: "Comercial",
            modificadoEn: "2026-09-09T13:49:00Z",
          },
        ]}
        idEjecutando={null}
        onEjecutar={() => {}}
        onCompartir={() => {}}
        hayFiltros={false}
      />,
    ),
  );

  const disparador = container.querySelector<HTMLButtonElement>(
    '[aria-haspopup="menu"]',
  );
  expect(disparador?.getAttribute("aria-label")).toBe("Acciones de Ventas");

  await act(async () => {
    disparador?.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
    );
    await new Promise((resolver) =>
      requestAnimationFrame(() => resolver(null)),
    );
  });
  const menu = container.querySelector('[role="menu"]');
  expect(menu).not.toBeNull();
  const opciones = [...(menu?.querySelectorAll('[role="menuitem"]') ?? [])];
  expect(opciones[0]?.textContent).toContain("Ver detalles");
  expect(opciones[1]?.textContent).toContain("Compartir");
  expect(document.activeElement?.textContent).toContain("Ver detalles");

  await act(async () => {
    document.activeElement?.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
    );
  });
  expect(document.activeElement?.textContent).toContain("Compartir");

  act(() => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  });
  expect(container.querySelector('[role="menu"]')).toBeNull();
  expect(document.activeElement).toBe(disparador);

  act(() => disparador?.click());
  expect(container.querySelector('[role="menu"]')).not.toBeNull();
  act(() => {
    document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  });
  expect(container.querySelector('[role="menu"]')).toBeNull();
});
