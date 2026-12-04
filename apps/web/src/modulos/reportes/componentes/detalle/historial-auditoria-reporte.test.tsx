import type { DetalleEjecucionReporte } from "@qlik/contratos";
import type { ResumenDescargaEjecucion } from "@qlik/contratos/descargas";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";

const navegar = vi.fn();
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navegar,
}));

import { HistorialAuditoriaReporte } from "./historial-auditoria-reporte";

const ejecucionBase: DetalleEjecucionReporte = {
  id: "e-1",
  organizacionId: "org-1",
  tenantQlikId: "tenant-1",
  flujoIdQlik: "flujo-1",
  flujoNombreSnapshot: "Test Flow",
  flujoEspacioIdQlik: null,
  automatizacionIdQlik: "auto-1",
  runIdQlik: "run-1",
  ejecutadoPorUsuarioId: null,
  automatizacionPersonalId: null,
  hashDataflowSha256: "a".repeat(64),
  scriptDataflow: "LOAD [id];",
  sqlBigQueryCompilado: "SELECT id FROM tabla",
  scriptExportacion: "EXPORT DATA",
  uriBaseGcs: "gs://bkt/reporte/e-1/",
  estado: "completada",
  versionCompilador: 2,
  etapaError: null,
  mensajeError: null,
  iniciadoEn: "2026-08-18T12:00:00Z",
  finalizadoEn: "2026-08-18T12:01:30Z",
  creadoEn: "2026-08-18T12:00:00Z",
};

let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
});

function montar(
  mostrarDetallesTecnicos: boolean,
  ejecucion: DetalleEjecucionReporte = ejecucionBase,
  id?: string,
  ejecucionesDescargables?: ReadonlySet<string>,
  resumenesDescarga?: ReadonlyMap<string, ResumenDescargaEjecucion>,
  hostQlik?: string,
) {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => {
    root?.render(
      <HistorialAuditoriaReporte
        ejecuciones={[ejecucion]}
        mostrarDetallesTecnicos={mostrarDetallesTecnicos}
        id={id}
        ejecucionesDescargables={ejecucionesDescargables}
        resumenesDescarga={resumenesDescarga}
        hostQlik={hostQlik}
      />,
    );
  });
  return container;
}

test("mantiene la evidencia técnica dentro del acordeón sin mostrarla fuera", () => {
  const vista = montar(false);
  expect(vista.textContent).toContain("Auditoría de ejecuciones");
  expect(vista.textContent).toContain("Ver auditoría técnica");
  expect(vista.textContent).toContain("SHA-256 completo");
  expect(vista.querySelector("details")?.open).toBe(false);
  expect(vista.textContent).toContain("Tiempo transcurrido: 1 min 30 s");
});

test("abre el historial del worker de Qlik Automate de la ejecución", () => {
  const vista = montar(
    false,
    ejecucionBase,
    undefined,
    undefined,
    undefined,
    "https://tenant.qlikcloud.com/",
  );
  const enlace = [...vista.querySelectorAll("a")].find((item) =>
    item.textContent?.includes("Ver worker en Qlik"),
  );

  expect(enlace?.getAttribute("href")).toBe(
    "https://tenant.qlikcloud.com/analytics/automations/editor/auto-1/history",
  );
  expect(enlace?.getAttribute("target")).toBe("_blank");
});

test("Ver archivos abre el reporte y la ejecución seleccionada", () => {
  navegar.mockClear();
  const vista = montar(
    false,
    ejecucionBase,
    "reporte-25",
    new Set([ejecucionBase.id]),
  );
  const boton = [...vista.querySelectorAll("button")].find((item) =>
    item.textContent?.includes("Ver archivos"),
  );

  expect(boton).toBeTruthy();
  act(() => boton?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
  expect(navegar).toHaveBeenCalledWith({
    to: "/descargas/ejecuciones/$ejecucionId",
    params: { ejecucionId: "e-1" },
  });
});

test("no ofrece Ver archivos cuando la ejecución no está compartida", () => {
  const vista = montar(false, ejecucionBase, "reporte-25", new Set());
  expect(vista.textContent).not.toContain("Ver archivos");
  expect(vista.textContent).toContain("Archivos no compartidos contigo");
});

test("muestra archivos agrupados y registros cuando la metadata está disponible", () => {
  const resumen = {
    id: "e-1",
    flujoIdQlik: "flujo-1",
    creadoPorUsuarioId: null,
    propietarioCorreo: null,
    reporteNombre: "Test Flow",
    automatizacionIdQlik: "auto-1",
    estado: "completada",
    mensajeError: null,
    creadoEn: "2026-08-18T12:00:00.000Z",
    finalizadoEn: "2026-08-18T12:01:30.000Z",
    archivos: [],
    filasExportadas: "2458729",
    resultado: {
      estado: "disponible",
      filasExportadas: "2458729",
      fuenteFilasExportadas: "procesamiento_resultado",
      partesDescarga: 3,
      tamanoBytes: "10485760",
    },
  } satisfies ResumenDescargaEjecucion;
  const vista = montar(
    false,
    ejecucionBase,
    "reporte-25",
    new Set(["e-1"]),
    new Map([["e-1", resumen]]),
  );

  expect(vista.textContent).toContain("3 archivos agrupados");
  expect(vista.textContent).toContain("2.458.729 registros");
});

test("mantiene el Job ID de BigQuery dentro de la auditoría técnica con acción de copia", () => {
  const vista = montar(false, {
    ...ejecucionBase,
    jobIdBigQuery: "bquxjob_1234567890_abcdef",
  });

  expect(vista.textContent).toContain("Job BQ");
  expect(vista.textContent).toContain("bquxjob_1234567890_abcdef");
  expect(vista.querySelector('[aria-label="Copiar Job BQ"]')).toBeTruthy();
  expect(vista.querySelector("details")?.open).toBe(false);
});

test("muestra los scripts técnicos sobre fondo claro al administrador", () => {
  const vista = montar(true);
  expect(vista.textContent).toContain("Ver auditoría técnica");
  expect(vista.textContent).toContain("Script Dataflow utilizado");
  const bloque = vista.querySelector("pre");
  expect(bloque?.className).toContain("bg-surface");
  expect(bloque?.className).not.toContain("bg-slate-950");
});

test("muestra métricas BigQuery y controles de copia en auditoría técnica", () => {
  const ejecucionConBigQuery: DetalleEjecucionReporte = {
    ...ejecucionBase,
    jobIdBigQuery: "job-xyz-789",
    bigQueryProjectId: "my-project",
    bigQueryLocation: "us-central1",
    metricas: {
      duracionTotalMs: 90000,
      duracionBigQueryMs: 45000,
      totalBytesProcessed: "4096",
      totalBytesBilled: "2048",
      totalSlotMs: "1024",
    },
  };
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  act(() => {
    root.render(
      <HistorialAuditoriaReporte
        ejecuciones={[ejecucionConBigQuery]}
        mostrarDetallesTecnicos={true}
      />,
    );
  });
  const texto = container.textContent ?? "";
  expect(texto).toContain("45 s");
  expect(texto).toContain("4 KB");
  expect(texto).toContain("job-xyz-789");
  expect(texto).toContain("my-project");
  expect(texto).toContain("us-central1");
  expect(texto).toContain("Copiar");
  act(() => root.unmount());
  container.remove();
});

test("prioriza la duración verificada y presenta errores duplicados de Talend de forma accionable", () => {
  const ejecucionConError: DetalleEjecucionReporte = {
    ...ejecucionBase,
    estado: "error",
    creadoEn: "2026-08-26T12:00:00Z",
    iniciadoEn: "2026-08-26T17:04:51Z",
    finalizadoEn: "2026-08-26T17:05:14Z",
    etapaError: "talend",
    mensajeError:
      "Talend terminó con HTTP 409 duplicate para el job_id por defecto.",
    metricas: {
      duracionTotalMs: 22578,
      duracionBigQueryMs: 17676,
      totalBytesProcessed: null,
      totalBytesBilled: null,
      totalSlotMs: null,
    },
  };
  const vista = document.createElement("div");
  document.body.append(vista);
  const root = createRoot(vista);
  act(() => {
    root.render(
      <HistorialAuditoriaReporte
        ejecuciones={[ejecucionConError]}
        mostrarDetallesTecnicos={false}
      />,
    );
  });

  expect(vista.textContent).toContain("Tiempo transcurrido: 22 s");
  expect(vista.textContent).toContain("BigQuery: 17 s");
  expect(vista.textContent).toContain(
    "La exportación no pudo iniciarse porque ya existe una solicitud con el mismo identificador. Intenta nuevamente en unos minutos.",
  );
  expect(vista.textContent).not.toContain("Talend terminó");
  expect(vista.textContent).not.toContain("HTTP 409");

  act(() => root.unmount());
  vista.remove();
});

test("oculta métricas BigQuery cuando no hay metadata", () => {
  const ejecucionSinBigQuery: DetalleEjecucionReporte = {
    ...ejecucionBase,
    jobIdBigQuery: undefined,
    bigQueryProjectId: undefined,
    bigQueryLocation: undefined,
    metricas: undefined,
  };
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  act(() => {
    root.render(
      <HistorialAuditoriaReporte
        ejecuciones={[ejecucionSinBigQuery]}
        mostrarDetallesTecnicos={true}
      />,
    );
  });
  const texto = container.textContent ?? "";
  expect(texto).not.toContain("job-xyz");
  expect(texto).not.toContain("Copiar job");
  expect(texto).not.toContain("Copiar run");
  act(() => root.unmount());
  container.remove();
});

test("una ejecución activa ofrece ver su progreso exacto", () => {
  navegar.mockClear();
  const vista = montar(
    false,
    { ...ejecucionBase, id: "e-activa", estado: "iniciada" },
    "reporte-25",
    new Set(["e-activa"]),
  );
  const boton = [...vista.querySelectorAll("button")].find((item) =>
    item.textContent?.includes("Ver progreso"),
  );
  expect(boton).toBeTruthy();
  act(() => boton?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
  expect(navegar).toHaveBeenCalledWith({
    to: "/reportes/$id/ejecuciones/$ejecucionId",
    params: { id: "reporte-25", ejecucionId: "e-activa" },
  });
});

test("indica cuando los archivos de una ejecución fueron eliminados", () => {
  const vista = montar(
    false,
    {
      ...ejecucionBase,
      id: "e-eliminada",
      resultado: {
        estado: "eliminado",
        partesDescarga: null,
        tamanoBytes: null,
      },
    },
    "reporte-25",
    new Set(["e-eliminada"]),
  );
  expect(vista.textContent).toContain(
    "Archivos eliminados: ya no están disponibles",
  );
});
