import { afterEach, expect, test } from "vitest";
import {
  correspondeCierreLocal,
  emitirCierreSesion,
  limpiarAlmacenamientoPrivado,
  suscribirCierreSesion,
} from "./cierre-sesion";

afterEach(() => {
  window.localStorage.clear();
});

test("recibe el aviso de cierre por el canal de respaldo", () => {
  const recibidos: Array<{ motivo: string }> = [];
  const desuscribir = suscribirCierreSesion((evento) => recibidos.push(evento));

  window.dispatchEvent(
    new StorageEvent("storage", {
      key: "qlik-report:evento-sesion",
      newValue: JSON.stringify({
        tipo: "cierre",
        motivo: "voluntario",
      }),
    }),
  );
  window.dispatchEvent(
    new StorageEvent("storage", {
      key: "qlik-report:evento-sesion",
      newValue: JSON.stringify({
        tipo: "cierre",
        motivo: "caducada",
      }),
    }),
  );
  window.dispatchEvent(
    new StorageEvent("storage", {
      key: "qlik-report:evento-sesion",
      newValue: "{no-json",
    }),
  );

  expect(recibidos.map((evento) => evento.motivo)).toEqual([
    "voluntario",
    "caducada",
  ]);

  desuscribir();
  window.dispatchEvent(
    new StorageEvent("storage", {
      key: "qlik-report:evento-sesion",
      newValue: JSON.stringify({ tipo: "cierre", motivo: "voluntario" }),
    }),
  );
  expect(recibidos).toHaveLength(2);
});

test("no trata un 401 del proveedor como cierre de la sesión local", () => {
  expect(correspondeCierreLocal("SESION_EXPIRADA")).toBe(false);
  expect(correspondeCierreLocal("SESION_REQUERIDA")).toBe(true);
  expect(correspondeCierreLocal("SESION_INVALIDA")).toBe(true);
  expect(correspondeCierreLocal("CREDENCIALES_QLIK_INVALIDAS")).toBe(true);
  expect(correspondeCierreLocal(undefined)).toBe(true);
});

test("limpia datos privados y conserva preferencias", () => {
  window.localStorage.setItem(
    "qlik-report:sesion-web-verificada:empresa.qlikcloud.com:web-1",
    "1",
  );
  window.localStorage.setItem(
    "qlik_cambio_espacio_pendiente:tenant-1:reporte-1",
    "{}",
  );
  window.localStorage.setItem("qlik-report:ultimo-entorno", "tenant-1");
  window.localStorage.setItem("qlik.descargas.preferencias.v1", "csv");

  limpiarAlmacenamientoPrivado();

  expect(
    window.localStorage.getItem(
      "qlik-report:sesion-web-verificada:empresa.qlikcloud.com:web-1",
    ),
  ).toBeNull();
  expect(
    window.localStorage.getItem(
      "qlik_cambio_espacio_pendiente:tenant-1:reporte-1",
    ),
  ).toBeNull();
  expect(window.localStorage.getItem("qlik-report:ultimo-entorno")).toBe(
    "tenant-1",
  );
  expect(window.localStorage.getItem("qlik.descargas.preferencias.v1")).toBe(
    "csv",
  );
});

test("no falla al emitir sin almacenamiento", () => {
  expect(() => emitirCierreSesion("voluntario")).not.toThrow();
});
