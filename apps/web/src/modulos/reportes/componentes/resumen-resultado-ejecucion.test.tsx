import type { DetalleEjecucionReporte } from "@qlik/contratos";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";

const navegar = vi.fn();
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navegar,
}));

import { ResumenResultadoEjecucion } from "./resumen-resultado-ejecucion";

const base: DetalleEjecucionReporte = {
  id: "exec-1",
  organizacionId: "org-1",
  tenantQlikId: "tenant-1",
  flujoIdQlik: "df-1",
  flujoNombreSnapshot: "Ventas",
  flujoEspacioIdQlik: "sp-1",
  automatizacionIdQlik: "auto-1",
  runIdQlik: "run-1",
  ejecutadoPorUsuarioId: null,
  automatizacionPersonalId: null,
  hashDataflowSha256: "a".repeat(64),
  scriptDataflow: "LOAD id;",
  sqlBigQueryCompilado: "SELECT id FROM ventas",
  scriptExportacion: "EXPORT DATA",
  uriBaseGcs: "gs://bucket/ventas/exec-1/",
  estado: "completada",
  versionCompilador: 2,
  etapaError: null,
  mensajeError: null,
  iniciadoEn: "2026-08-18T12:00:00Z",
  finalizadoEn: "2026-08-18T12:05:00Z",
  creadoEn: "2026-08-18T12:00:00Z",
  resultado: {
    estado: "disponible",
    partesDescarga: 2,
    tamanoBytes: "10485760",
  },
};

function renderizar(
  ejecucion: DetalleEjecucionReporte = base,
  accesoArchivos: "cargando" | "permitido" | "denegado" = "permitido",
) {
  return renderToStaticMarkup(
    <ResumenResultadoEjecucion
      ejecucion={ejecucion}
      accesoArchivos={accesoArchivos}
    />,
  );
}

test("muestra métricas reales y conserva la precisión de enteros grandes", () => {
  const html = renderizar({
    ...base,
    filasExportadas: "99999999999999999999",
    metricas: {
      duracionTotalMs: 300000,
      duracionBigQueryMs: 250000,
      totalBytesProcessed: "1073741824",
      totalBytesBilled: "1073741824",
      totalSlotMs: "1000",
    },
    costo: {
      tarifaUsdPorTiBAplicada: "6.25",
      costoBigQueryUsd: "1234.56",
      moneda: "USD",
      versionFormula: 1,
    },
  });
  expect(html).toContain("Costo calculado de BigQuery");
  expect(html).toContain("$1,234.56 USD");
  expect(html).toContain("99.999.999.999.999.999.999");
  expect(html).toContain("1 GiB");
  expect(html).toContain("5 min");
});

test("distingue archivos pendientes, eliminados y con error parcial", () => {
  const pendiente = renderizar({
    ...base,
    resultado: { estado: "pendiente", partesDescarga: null, tamanoBytes: null },
  });
  expect(pendiente).toContain("todavía se están preparando");
  expect(pendiente).toContain("se actualiza automáticamente");
  expect(pendiente).not.toContain("Ver descargas");

  const eliminado = renderizar({
    ...base,
    resultado: { estado: "eliminado", partesDescarga: null, tamanoBytes: null },
  });
  expect(eliminado).toContain("fueron eliminados");
  expect(eliminado).not.toContain("Ver descargas");

  const parcial = renderizar({
    ...base,
    resultado: {
      estado: "error_parcial",
      partesDescarga: 1,
      tamanoBytes: "10",
    },
  });
  expect(parcial).toContain("Algunos archivos no pudieron generarse");
  expect(parcial).not.toContain("Ver descargas");
});

test("solo habilita la descarga cuando el usuario tiene acceso", () => {
  expect(renderizar(base, "permitido")).toContain("Ver descargas");
  const denegado = renderizar(base, "denegado");
  expect(denegado).toContain("No tienes acceso a los resultados.");
  expect(denegado).toContain("Reporte completado");
  expect(denegado).not.toContain("Tamaño de los resultados");
  expect(denegado).not.toContain("Duración de BigQuery");
  expect(denegado).not.toContain("Costo calculado");
  expect(denegado).not.toContain("Ver descargas");
  const cargando = renderizar(base, "cargando");
  expect(cargando).toContain("Verificando tus permisos");
  expect(cargando).toContain("disabled");
});

test("informa una ejecución detenida sin inventar métricas", () => {
  const html = renderizar({
    ...base,
    estado: "detenida",
    resultado: null,
    metricas: null,
    filasExportadas: null,
    costo: null,
  });
  expect(html).toContain("La ejecución se detuvo antes de finalizar");
  expect(html).toContain("Ejecución detenida");
  expect(html).toContain(
    "La disponibilidad de archivos parciales todavía no está confirmada",
  );
  expect(html).not.toContain("Todavía no hay métricas");
  expect(html).not.toContain("Costo calculado");
});
