import type { DetalleEjecucionReporte } from "@qlik/contratos";
import type { ResumenDescargaEjecucion } from "@qlik/contratos/descargas";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";

const navegar = vi.fn();
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navegar,
}));

import {
  HistorialAuditoriaReporte,
  evaluarDisponibilidadArchivos,
} from "./historial-auditoria-reporte";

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
  ejecutadoPorNombre: "Ana Pérez",
  ejecutadoPorCorreo: "ana@empresa.com",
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
  metricas: {
    duracionTotalMs: 90000,
    duracionBigQueryMs: 45000,
    totalBytesProcessed: "4096",
    totalBytesBilled: "2048",
    totalSlotMs: "1024",
  },
  jobIdBigQuery: "job-xyz-789",
  bigQueryProjectId: "my-project",
  bigQueryLocation: "us-central1",
};

let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
  navegar.mockClear();
});

function montar({
  ejecuciones = [ejecucionBase],
  mostrarDetallesTecnicos = false,
  id = undefined as string | undefined,
  ejecucionesDescargables = undefined as ReadonlySet<string> | undefined,
  resumenesDescarga = undefined as
    | ReadonlyMap<string, ResumenDescargaEjecucion>
    | undefined,
  hostQlik = undefined as string | undefined,
  cargando = false,
  error = undefined as unknown,
  descargasCargando = false,
  descargasError = false,
} = {}) {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => {
    root?.render(
      <HistorialAuditoriaReporte
        ejecuciones={ejecuciones}
        mostrarDetallesTecnicos={mostrarDetallesTecnicos}
        id={id}
        ejecucionesDescargables={ejecucionesDescargables}
        resumenesDescarga={resumenesDescarga}
        hostQlik={hostQlik}
        cargando={cargando}
        error={error}
        descargasCargando={descargasCargando}
        descargasError={descargasError}
      />,
    );
  });
  return container;
}

function expandir(vista: HTMLElement) {
  const boton = [...vista.querySelectorAll("button")].find((item) =>
    item.textContent?.includes("Ver detalle"),
  );
  act(() => boton?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
}

test("muestra un estado vacío claro sin duplicar la acción de ejecutar", () => {
  const vista = montar({ ejecuciones: [] });
  expect(vista.textContent).toContain("Todavía no hay ejecuciones");
  expect(vista.textContent).toContain(
    "El historial se mostrará aquí cuando ejecutes el reporte.",
  );
  expect(vista.textContent).not.toContain("Ejecutar reporte");
});

test("presenta la tabla compacta con fecha, autor, estado, duración y resultado", () => {
  const vista = montar({ ejecucionesDescargables: new Set(["e-1"]) });
  expect(vista.textContent).toContain("Fecha");
  expect(vista.textContent).toContain("Ejecutado por");
  expect(vista.textContent).toContain("18 ago 2026 · 12:00");
  expect(vista.textContent).toContain("Ana Pérez");
  expect(vista.textContent).toContain("Completada");
  expect(vista.textContent).toContain("1 min 30 s");
  expect(vista.querySelector("table")).toBeTruthy();
  expect(vista.querySelector('[scope="col"]')).toBeTruthy();
});

test("no muestra el correo ni la información técnica a un perfil operativo", () => {
  const vista = montar({ mostrarDetallesTecnicos: false });
  expandir(vista);
  expect(vista.textContent).not.toContain("ana@empresa.com");
  expect(vista.textContent).not.toContain("LOAD [id]");
  expect(vista.textContent).not.toContain("SHA-256");
  expect(vista.textContent).not.toContain("Ver worker en Qlik");
});

test("muestra la información técnica expandida solo al perfil autorizado", () => {
  const vista = montar({
    mostrarDetallesTecnicos: true,
    hostQlik: "https://tenant.qlikcloud.com/",
  });
  expect(vista.textContent).not.toContain("LOAD [id]");
  expandir(vista);
  expect(vista.textContent).toContain("Información técnica");
  expect(vista.textContent).toContain("Script Dataflow utilizado");
  expect(vista.textContent).toContain("LOAD [id]");
  expect(vista.textContent).toContain("job-xyz-789");
  expect(vista.textContent).toContain("ana@empresa.com");
  const enlace = [...vista.querySelectorAll("a")].find((item) =>
    item.textContent?.includes("Ver worker en Qlik"),
  );
  expect(enlace?.getAttribute("href")).toContain(
    "/automations/editor/auto-1/history",
  );
});

test("no infiere falta de permisos cuando la ejecución no aparece en descargas", () => {
  const vista = montar({
    id: "reporte-25",
    ejecucionesDescargables: new Set(),
  });
  expect(vista.textContent).toContain("Disponibilidad no confirmada");
  expect(vista.textContent).not.toContain("Archivos no compartidos");
  expandir(vista);
  expect(vista.textContent).toContain(
    "No fue posible confirmar si esta ejecución generó archivos.",
  );
  expect(vista.textContent).not.toContain("Ver archivos");
});

test("mantiene la ejecución sin descargas en consulta y en error", () => {
  const cargando = montar({
    ejecucionesDescargables: undefined,
    descargasCargando: true,
  });
  expect(cargando.textContent).toContain("Consultando archivos…");
  expect(cargando.textContent).not.toContain("Ver archivos");

  const conError = montar({
    ejecucionesDescargables: undefined,
    descargasError: true,
  });
  expect(conError.textContent).toContain("Disponibilidad no confirmada");
  expect(conError.textContent).not.toContain("Ver archivos");
  expandir(conError);
  expect(conError.textContent).toContain(
    "No se pudo consultar la disponibilidad de archivos.",
  );
});

test("evalúa los estados de disponibilidad sin inferir causas", () => {
  const base = {
    ejecucion: ejecucionBase,
    descargable: false,
    descargasCargando: false,
    descargasError: false,
  };
  expect(
    evaluarDisponibilidadArchivos({
      ...base,
      ejecucion: {
        ...ejecucionBase,
        resultado: {
          estado: "eliminado",
          partesDescarga: null,
          tamanoBytes: null,
        },
      },
    }).texto,
  ).toBe("Archivos eliminados");
  expect(
    evaluarDisponibilidadArchivos({
      ...base,
      ejecucion: {
        ...ejecucionBase,
        resultado: {
          estado: "sin_archivos",
          partesDescarga: 0,
          tamanoBytes: null,
        },
      },
    }).texto,
  ).toBe("Sin archivos generados");
  expect(
    evaluarDisponibilidadArchivos({
      ...base,
      ejecucion: { ...ejecucionBase, estado: "error" },
    }).texto,
  ).toBe("Sin archivos");
  expect(
    evaluarDisponibilidadArchivos({
      ...base,
      ejecucion: {
        ...ejecucionBase,
        resultado: {
          estado: "disponible",
          partesDescarga: 1,
          tamanoBytes: "0",
        },
      },
    }),
  ).toMatchObject({
    texto: "Disponibilidad no confirmada",
    puedeVer: false,
  });
});

test("Ver archivos navega a la ejecución cuando está compartida", () => {
  const vista = montar({
    id: "reporte-25",
    ejecucionesDescargables: new Set(["e-1"]),
  });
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

test("distingue completada sin registros y muestra el mensaje explicativo", () => {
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
    filasExportadas: "0",
    resultado: {
      estado: "disponible",
      filasExportadas: "0",
      fuenteFilasExportadas: "procesamiento_resultado",
      partesDescarga: 0,
      tamanoBytes: "0",
    },
  } satisfies ResumenDescargaEjecucion;
  const vista = montar({
    resumenesDescarga: new Map([["e-1", resumen]]),
    ejecucionesDescargables: new Set(["e-1"]),
  });
  expect(vista.textContent).toContain("Sin registros");
  expandir(vista);
  expect(vista.textContent).toContain(
    "La ejecución terminó correctamente, pero no devolvió datos.",
  );
});

test("muestra un error operativo seguro y el detalle técnico solo al autorizado", () => {
  const conError: DetalleEjecucionReporte = {
    ...ejecucionBase,
    estado: "error",
    mensajeError: "HTTP 409 duplicate job_id secreto",
  };
  const operativo = montar({ ejecuciones: [conError] });
  expandir(operativo);
  expect(operativo.textContent).toContain("La ejecución no pudo completarse.");
  expect(operativo.textContent).not.toContain("HTTP 409");

  const tecnico = montar({
    ejecuciones: [conError],
    mostrarDetallesTecnicos: true,
  });
  expandir(tecnico);
  expect(tecnico.textContent).toContain("Error técnico de la ejecución");
  expect(tecnico.textContent).toContain("HTTP 409 duplicate job_id secreto");
});

test("distingue la carga y el error del historial", () => {
  const cargando = montar({ ejecuciones: [], cargando: true });
  expect(cargando.textContent).toContain("Cargando historial");
  expect(cargando.textContent).not.toContain("Todavía no hay ejecuciones");

  const conError = montar({
    ejecuciones: [],
    error: new Error("fallo interno"),
  });
  expect(conError.textContent).toContain("No se pudo cargar el historial");
  expect(conError.textContent).not.toContain("fallo interno");
});
