import type { QlikProgram } from "../ast.js";
import type { PlanCompilacionVNext } from "../ir.js";
import { ejecutarProgramaQlik } from "./control.js";
import { EstadoAnalisisSemantico, type ResolverSqlNativo } from "./estado.js";

export function analizarProgramaQlik(
  program: QlikProgram,
  resolverSqlNativo?: ResolverSqlNativo,
): PlanCompilacionVNext {
  const estado = new EstadoAnalisisSemantico(resolverSqlNativo);
  ejecutarProgramaQlik(program, estado);
  return estado.toPlan();
}
