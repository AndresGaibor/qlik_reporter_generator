import type { ResumenDescargaEjecucion } from "@qlik/contratos/descargas";
import { expect, test } from "vitest";
import { presentarEstadoAdministracion } from "./presentacion-administracion";

function ejecucion(
  estado: string,
  resultado?: ResumenDescargaEjecucion["resultado"],
): ResumenDescargaEjecucion {
  return {
    id: "00000001-1111-4111-8111-000000000001",
    flujoIdQlik: "df-1",
    reporteNombre: "Ventas",
    automatizacionIdQlik: "auto-1",
    estado,
    mensajeError: null,
    creadoEn: "2026-12-01T10:00:00.000Z",
    finalizadoEn: null,
    archivos: [],
    resultado,
  };
}

test("distingue disponibilidad, progreso y fallo con acciones contextuales", () => {
  expect(presentarEstadoAdministracion(ejecucion("iniciada"))).toMatchObject({
    etiqueta: "Procesando datos",
    accion: "Ver progreso",
  });
  expect(
    presentarEstadoAdministracion({
      ...ejecucion("completada", { estado: "disponible" }),
      archivosExistentes: true,
    }),
  ).toMatchObject({ etiqueta: "Archivos disponibles", accion: "Ver archivos" });
  expect(
    presentarEstadoAdministracion(
      ejecucion("completada", { estado: "disponible" }),
    ),
  ).toMatchObject({ etiqueta: "Disponibilidad sin confirmar" });
  expect(
    presentarEstadoAdministracion(
      ejecucion("completada", { estado: "error_parcial" }),
    ),
  ).toMatchObject({
    etiqueta: "Resultados incompletos",
    accion: "Ver resultados",
  });
  expect(
    presentarEstadoAdministracion(
      ejecucion("completada", { estado: "eliminado" }),
    ),
  ).toMatchObject({
    etiqueta: "Archivos eliminados",
    accion: "Ver detalle",
  });
  expect(
    presentarEstadoAdministracion(
      ejecucion("completada", {
        estado: "sin_archivos",
        filasExportadas: "0",
      }),
    ),
  ).toMatchObject({ etiqueta: "Sin registros", accion: "Ver detalle" });
  expect(
    presentarEstadoAdministracion(
      ejecucion("completada", {
        estado: "sin_archivos",
        filasExportadas: "1284500",
      }),
    ),
  ).toMatchObject({ etiqueta: "Sin archivos", accion: "Ver detalle" });
  expect(presentarEstadoAdministracion(ejecucion("error"))).toMatchObject({
    etiqueta: "Fallida",
    accion: "Ver detalle",
  });
  expect(presentarEstadoAdministracion(ejecucion("detenida"))).toMatchObject({
    etiqueta: "Cancelada",
    accion: "Ver detalle",
  });
  expect(
    presentarEstadoAdministracion(ejecucion("error", { estado: "pendiente" })),
  ).toMatchObject({ etiqueta: "Fallida", categoria: "fallidas" });
});

test("no presenta una ejecución completada sin resultado como éxito", () => {
  expect(presentarEstadoAdministracion(ejecucion("completada"))).toMatchObject({
    etiqueta: "Disponibilidad sin confirmar",
    accion: "Ver detalle",
  });
});
