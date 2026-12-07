import { describe, expect, test } from "vitest";
import {
  abreviarIdEjecucion,
  calcularDuracion,
  extraerMensajeError,
  nombreEspacioVisible,
  presentarEstadoEjecucion,
  presentarPeriodoCalendario,
} from "./utiles-presentacion-reporte";

describe("presentación operativa del reporte", () => {
  test("traduce los estados técnicos y asigna su tono", () => {
    expect(presentarEstadoEjecucion("finished")).toEqual({
      etiqueta: "Completada",
      tono: "exito",
      enCurso: false,
    });
    expect(presentarEstadoEjecucion("running")).toEqual({
      etiqueta: "En ejecución",
      tono: "progreso",
      enCurso: true,
    });
    expect(presentarEstadoEjecucion("failed").etiqueta).toBe("Fallida");
  });

  test("calcula una duración legible", () => {
    expect(
      calcularDuracion("2026-07-30T10:00:00.000Z", "2026-07-30T10:01:30.000Z"),
    ).toBe("1 min 30 s");
  });
});

describe("identificadores y errores", () => {
  test("abrevia identificadores largos sin perder sus extremos", () => {
    expect(abreviarIdEjecucion("12345678-1234-1234-1234-123456789abc")).toBe(
      "12345678…789abc",
    );
    expect(abreviarIdEjecucion("run-123")).toBe("run-123");
  });

  test("extrae mensajes útiles desde respuestas heterogéneas", () => {
    expect(extraerMensajeError("Conexión rechazada")).toBe(
      "Conexión rechazada",
    );
    expect(extraerMensajeError({ message: "Credenciales inválidas" })).toBe(
      "Credenciales inválidas",
    );
    expect(extraerMensajeError({ error: { message: "Tiempo agotado" } })).toBe(
      "Tiempo agotado",
    );
    expect(extraerMensajeError(undefined)).toBeNull();
  });
});

describe("fechas de calendario", () => {
  test("conserva los días originales en el mismo mes y año", () => {
    expect(presentarPeriodoCalendario("2026-11-01", "2026-11-30")).toBe(
      "1–30 nov 2026",
    );
  });

  test("formatea el primer y el último día del mes", () => {
    expect(presentarPeriodoCalendario("2026-11-01", "2026-11-01")).toBe(
      "1 nov 2026",
    );
    expect(presentarPeriodoCalendario("2026-11-30", "2026-11-30")).toBe(
      "30 nov 2026",
    );
  });

  test("formatea rangos entre meses y años distintos", () => {
    expect(presentarPeriodoCalendario("2026-11-28", "2026-12-03")).toBe(
      "28 nov – 3 dic 2026",
    );
    expect(presentarPeriodoCalendario("2026-12-28", "2027-01-03")).toBe(
      "28 dic 2026 – 3 ene 2027",
    );
  });

  test("acepta el 29 de febrero de un año bisiesto y rechaza el inválido", () => {
    expect(presentarPeriodoCalendario("2028-02-29", "2028-02-29")).toBe(
      "29 feb 2028",
    );
    expect(presentarPeriodoCalendario("2026-02-29", "2026-03-01")).toBeNull();
  });

  test("devuelve null ante fechas inválidas", () => {
    expect(presentarPeriodoCalendario("2026-13-01", "2026-13-30")).toBeNull();
    expect(presentarPeriodoCalendario("01/11/2026", "2026-11-30")).toBeNull();
    expect(presentarPeriodoCalendario("2026-11-01", "no-es-fecha")).toBeNull();
  });

  test("formatea cuando solo existe fecha inicial o final", () => {
    expect(presentarPeriodoCalendario("2026-11-01", undefined)).toBe(
      "1 nov 2026",
    );
    expect(presentarPeriodoCalendario(undefined, "2026-11-30")).toBe(
      "30 nov 2026",
    );
    expect(presentarPeriodoCalendario(undefined, undefined)).toBeNull();
  });
});

test("presenta el espacio sin exponer identificadores técnicos", () => {
  expect(nombreEspacioVisible("Operación comercial", "sp-1")).toBe(
    "Operación comercial",
  );
  expect(nombreEspacioVisible(null)).toBe("Espacio no disponible");
  expect(nombreEspacioVisible("", "sp-1")).toBe("Espacio no disponible");
  expect(
    nombreEspacioVisible("11111111-1111-4111-8111-111111111111", "sp-1"),
  ).toBe("Espacio no disponible");
  expect(nombreEspacioVisible(null, null, "personal")).toBe("Personal");
  expect(nombreEspacioVisible("Personal", null)).toBe("Personal");
  expect(nombreEspacioVisible(null, null, "desconocido")).toBe(
    "Espacio no disponible",
  );
});
