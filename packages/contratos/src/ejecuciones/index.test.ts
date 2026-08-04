import { expect, test } from "bun:test";
import { esquemaEstadoEjecucion } from "./index";

test("acepta los estados de cancelacion de una ejecucion", () => {
  expect(esquemaEstadoEjecucion.safeParse("cancelando").success).toBe(true);
  expect(esquemaEstadoEjecucion.safeParse("cancelada").success).toBe(true);
});
