import { GROUPED_FUNCTIONS } from "../agregados-financieros/catalogo.js";
import { type ExprQlik, parsearExpresionQlik } from "../expresiones-qlik.js";
import type { SourceSpan } from "../modelo.js";
import type { EspecificacionLoadVNext } from "../parser-carga.js";
import { fail } from "./errores.js";

// Row aggregations are distinct from scalar Range* and financial functions.
const ROW_AGGREGATIONS = new Set([
  ...GROUPED_FUNCTIONS,
  "sum",
  "avg",
  "min",
  "max",
  "count",
  "nullcount",
  "numericcount",
  "textcount",
  "missingcount",
  "correl",
  "stdev",
  "fractile",
  "fractileexc",
  "median",
  "skew",
  "kurtosis",
  "sterr",
  "steyx",
  "chi2test_chi2",
  "chi2test_df",
]);

function isAggregate(expression: ExprQlik): boolean {
  if (expression.kind !== "call") return false;
  const name = expression.name.toLowerCase();
  return (
    ROW_AGGREGATIONS.has(name) ||
    /^(linest_|ttest(?:1)?w?_|ztestw?_)/.test(name)
  );
}

function children(expression: ExprQlik): ExprQlik[] {
  switch (expression.kind) {
    case "call":
      return expression.args;
    case "binary":
      return [expression.left, expression.right];
    case "unary":
      return [expression.operand];
    default:
      return [];
  }
}

function containsAggregate(expression: ExprQlik): boolean {
  return (
    isAggregate(expression) || children(expression).some(containsAggregate)
  );
}

// Compare syntax, not whitespace or lowercased string literals. Function names
// are insensitive to case; field names and literal contents remain intact.
function key(expression: ExprQlik): string {
  if (expression.kind === "call")
    return JSON.stringify([
      "call",
      expression.name.toLowerCase(),
      expression.modifiers ?? [],
      expression.args.map(key),
    ]);
  if (expression.kind === "binary")
    return JSON.stringify([
      "binary",
      expression.operator,
      key(expression.left),
      key(expression.right),
    ]);
  if (expression.kind === "unary")
    return JSON.stringify([
      "unary",
      expression.operator,
      key(expression.operand),
    ]);
  return JSON.stringify(expression);
}

export function analizarAmbitoAgregacion(
  spec: EspecificacionLoadVNext,
  span: SourceSpan,
): boolean {
  const projections = spec.fields.map((field) =>
    parsearExpresionQlik(field.expression),
  );
  const groups = spec.groupBy.map(parsearExpresionQlik);
  if (spec.where && containsAggregate(parsearExpresionQlik(spec.where)))
    fail(
      "AGGREGATION_IN_WHERE",
      "TYPE_SEMANTICS",
      "WHERE de LOAD se evalúa antes de las agregaciones; requiere una carga posterior",
      span,
    );
  if (groups.some(containsAggregate))
    fail(
      "AGGREGATION_IN_GROUP_BY",
      "TYPE_SEMANTICS",
      "GROUP BY no admite funciones de agregación",
      span,
    );
  const grouped = groups.length > 0 || projections.some(containsAggregate);
  if (!grouped) return false;
  if (spec.distinct)
    fail(
      "AGGREGATION_LOAD_DISTINCT_UNSUPPORTED",
      "UNSUPPORTED_SEMANTICS",
      "DISTINCT de LOAD agregado requiere una deduplicación posterior explícita",
      span,
    );
  const groupKeys = new Set(groups.map(key));
  function validate(expression: ExprQlik, insideAggregate = false): void {
    if (!insideAggregate && groupKeys.has(key(expression))) return;
    if (isAggregate(expression)) {
      if (insideAggregate)
        fail(
          "AGGREGATION_NESTED_UNSUPPORTED",
          "UNSUPPORTED_SEMANTICS",
          "Las agregaciones anidadas requieren una carga o ámbito intermedio explícito",
          span,
        );
      for (const child of children(expression)) validate(child, true);
      return;
    }
    if (
      !insideAggregate &&
      (expression.kind === "identifier" || expression.kind === "wildcard")
    )
      fail(
        "AGGREGATION_FIELD_NOT_GROUPED",
        "TYPE_SEMANTICS",
        `El campo ${expression.kind === "identifier" ? expression.name : "*"} debe pertenecer a GROUP BY o estar dentro de una agregación`,
        span,
      );
    for (const child of children(expression)) validate(child, insideAggregate);
  }
  for (const projection of projections) validate(projection);
  return true;
}

export function validarAmbitoInterRegistro(
  isAggregate: boolean,
  hasStatefulSemantics: boolean,
  span: SourceSpan,
): void {
  if (isAggregate && hasStatefulSemantics)
    fail(
      "AGGREGATION_STATEFUL_UNSUPPORTED",
      "UNSUPPORTED_SEMANTICS",
      "Las agregaciones y funciones inter-record requieren cargas separadas",
      span,
    );
}
