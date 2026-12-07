import { emitirPredicadoComodin } from "./comodines.js";
import {
  emitNumericComponent,
  emitNumericValue,
  emitTextValue,
  emitValue,
} from "./core-valores.js";
import { serializarExpresionQlik } from "./dual.js";
import { qlikNumeric } from "./numericas.js";
import { esTipoNumericoBigQuery, tipoCampoBigQuery } from "./tipado-campos.js";
import type { EntornoExpresionQlik, ExprQlik } from "./tipos.js";
import {
  arity,
  arityRange,
  fail,
  parenthesize,
  quoteIdentifier,
  requiredArgument,
} from "./utilidades.js";

export function emitUnary(
  expression: Extract<ExprQlik, { kind: "unary" }>,
  environment: EntornoExpresionQlik,
): string {
  const operand = emitValue(expression.operand, environment);
  if (expression.operator === "+")
    return `+${parenthesize(emitNumericValue(expression.operand, environment))}`;
  if (expression.operator === "-")
    return `-${parenthesize(emitNumericValue(expression.operand, environment))}`;
  if (expression.operator === "not")
    return `CASE WHEN ${emitCondition(expression.operand, environment)} THEN 0 ELSE -1 END`;
  if (expression.operator === "bitnot")
    return qlikInt32(`~(${qlikInt32(operand)})`);
  fail(
    "OPERATOR_NOT_RUNTIME_IMPLEMENTED",
    `Operador ${expression.operator} aún no implementado`,
    expression.operator,
    0,
  );
}

export function emitBinary(
  expression: Extract<ExprQlik, { kind: "binary" }>,
  environment: EntornoExpresionQlik,
): string {
  const op = expression.operator;
  if (["+", "-", "*", "/"].includes(op)) {
    return emitNumericValue(expression, environment);
  }
  if (op === "&") return emitConcat(expression, environment);
  if (op === "like" || op === "not like") {
    const condition = emitLikeCondition(expression, environment);
    // Evaluate the predicate once, preserving Qlik numeric booleans and NULL.
    return `CASE (${condition}) WHEN TRUE THEN -1 WHEN FALSE THEN 0 ELSE NULL END`;
  }
  if (["bitand", "bitor", "bitxor", "<<", ">>"].includes(op))
    return emitBitwiseBinary(expression, environment);
  if (["=", "<>", "<", ">", "<=", ">=", "precedes", "follows"].includes(op)) {
    return `CASE WHEN ${emitComparisonCondition(expression, environment)} THEN -1 WHEN ${emitComparisonNullCase(expression, environment)} THEN NULL ELSE 0 END`;
  }
  if (["and", "or", "xor"].includes(op)) {
    const condition = emitLogicalCondition(expression, environment);
    return `CASE WHEN ${condition} THEN -1 ELSE 0 END`;
  }
  fail(
    "OPERATOR_NOT_RUNTIME_IMPLEMENTED",
    `Operador ${op} aún no implementado`,
    op,
    0,
  );
}

export function qlikInt32(sql: string): string {
  const numeric = qlikNumeric(sql);
  const truncated = `TRUNC(${numeric})`;
  const unsigned = `MOD(MOD(${truncated}, 4294967296) + 4294967296, 4294967296)`;
  return `CASE WHEN ${numeric} IS NULL THEN NULL WHEN ${unsigned} >= 2147483648 THEN CAST(${unsigned} - 4294967296 AS INT64) ELSE CAST(${unsigned} AS INT64) END`;
}

export function emitApplyMap(
  expression: Extract<ExprQlik, { kind: "call" }>,
  environment: EntornoExpresionQlik,
  context: "value" | "numeric" | "numeric_component" | "text",
): string {
  arityRange(expression.name, expression.args, 2, 3);
  const keyExpression = expression.args[1];
  if (!keyExpression)
    fail(
      "FUNCTION_ARITY",
      `${expression.name} requiere una expresión de clave`,
      expression.name,
      0,
    );
  const binding = environment.applyMapBindings?.get(
    serializarExpresionQlik(expression),
  );
  if (!binding)
    fail(
      "APPLYMAP_REQUIRES_TYPED_DUAL_LOWERING",
      "ApplyMap requiere MAPPING y representación dual tipada para preservar hit NULL, default y componente numérico",
      expression.name,
      0,
    );

  const hit = `${binding.alias}.${quoteIdentifier(binding.hitField)}`;
  const valueField =
    context === "numeric" || context === "numeric_component"
      ? binding.lookupNumericField
      : binding.lookupTextField;
  const mapped = `${binding.alias}.${quoteIdentifier(valueField)}`;
  const fallbackExpression = binding.defaultExpression ?? binding.keyExpression;
  const fallback =
    context === "numeric_component"
      ? emitNumericComponent(fallbackExpression, environment)
      : context === "numeric"
        ? emitNumericValue(fallbackExpression, environment)
        : emitTextValue(fallbackExpression, environment);
  return `CASE WHEN ${hit} THEN ${mapped} ELSE ${fallback} END`;
}

export function emitBitwiseBinary(
  expression: Extract<ExprQlik, { kind: "binary" }>,
  environment: EntornoExpresionQlik,
): string {
  if (expression.operator === ">>")
    fail(
      "OPERATOR_RIGHT_SHIFT_REQUIRES_REFERENCE_VECTOR",
      "Qlik usa signed-32 pero no documenta la extensión de signo para >> sobre negativos",
      expression.operator,
      0,
    );
  const left = qlikInt32(emitValue(expression.left, environment));
  const right = qlikInt32(emitValue(expression.right, environment));
  const operator =
    expression.operator === "bitand"
      ? "&"
      : expression.operator === "bitor"
        ? "|"
        : expression.operator === "bitxor"
          ? "^"
          : "<<";
  if (operator === "<<")
    return `CASE WHEN ${left} IS NULL OR ${right} IS NULL OR ${right} < 0 THEN NULL WHEN ${right} >= 32 THEN 0 ELSE ${qlikInt32(`(${left}) << (${right})`)} END`;
  return qlikInt32(`(${left}) ${operator} (${right})`);
}

export function emitCondition(
  expression: ExprQlik,
  environment: EntornoExpresionQlik,
): string {
  if (
    expression.kind === "call" &&
    expression.name.toLowerCase() === "isnull"
  ) {
    arity(expression.name, expression.args, 1);
    return `${emitValue(requiredArgument(expression.args[0]), environment)} IS NULL`;
  }
  if (
    expression.kind === "call" &&
    [
      "index",
      "len",
      "match",
      "mixmatch",
      "wildmatch",
      "matchregex",
      "matchregexi",
    ].includes(expression.name.toLowerCase())
  ) {
    return `COALESCE((${emitValue(expression, environment)}) != 0, FALSE)`;
  }
  if (expression.kind === "binary") {
    if (
      ["=", "<>", "<", ">", "<=", ">=", "precedes", "follows"].includes(
        expression.operator,
      )
    )
      return emitComparisonCondition(expression, environment);
    if (["and", "or", "xor"].includes(expression.operator))
      return emitLogicalCondition(expression, environment);
    if (["like", "not like"].includes(expression.operator))
      return emitLikeCondition(expression, environment);
  }
  if (expression.kind === "unary" && expression.operator === "not")
    return `NOT (${emitCondition(expression.operand, environment)})`;
  return `COALESCE(${emitNumericComponent(expression, environment)} != 0, FALSE)`;
}

export function emitComparisonCondition(
  expression: Extract<ExprQlik, { kind: "binary" }>,
  environment: EntornoExpresionQlik,
): string {
  if (["like", "not like"].includes(expression.operator))
    return emitLikeCondition(expression, environment);
  if (expression.operator === "precedes" || expression.operator === "follows") {
    const op = expression.operator === "precedes" ? "<" : ">";
    return `${emitTextValue(expression.left, environment)} ${op} ${emitTextValue(expression.right, environment)}`;
  }
  const left = emitComparisonOperand(
    expression.left,
    expression.right,
    environment,
  );
  const right = emitComparisonOperand(
    expression.right,
    expression.left,
    environment,
  );
  const operator = expression.operator === "<>" ? "!=" : expression.operator;
  const dual = emitDualComparison(expression, operator, environment);
  const mixed =
    dual ??
    emitMixedNumericTextComparison(
      expression,
      left,
      right,
      operator,
      environment,
    );
  const comparison = mixed ?? `${left} ${operator} ${right}`;
  // Retain the legacy Qlik-script rule for <>; Dataflow-generated NULL guards
  // are compiled separately and must not be inferred from the operator alone.
  if (expression.operator === "<>")
    return `((${left} IS NULL) != (${right} IS NULL) OR ${comparison})`;
  return comparison;
}

function comparisonKind(
  expression: ExprQlik,
  environment: EntornoExpresionQlik,
): "number" | "text" | undefined {
  if (expression.kind === "number") return "number";
  if (expression.kind === "string") return "text";
  if (expression.kind !== "identifier") return undefined;
  const type = tipoCampoBigQuery(expression.name, environment);
  if (esTipoNumericoBigQuery(type)) return "number";
  if (type === "STRING") return "text";
  return undefined;
}

function emitDualComparison(
  expression: Extract<ExprQlik, { kind: "binary" }>,
  operator: string,
  environment: EntornoExpresionQlik,
): string | undefined {
  const isDual = (operand: ExprQlik) =>
    operand.kind === "identifier" &&
    !!environment.dualComponents?.[operand.name];
  if (!isDual(expression.left) && !isDual(expression.right)) return undefined;
  const numeric = (operand: ExprQlik): string | undefined => {
    if (isDual(operand)) return emitNumericComponent(operand, environment);
    const kind = comparisonKind(operand, environment);
    if (kind === "number") return emitValue(operand, environment);
    if (kind !== "text") return undefined;
    if (environment.decimalSep && environment.decimalSep !== ".")
      fail(
        "MIXED_COMPARISON_LOCALE_UNSUPPORTED",
        "La comparación dual requiere validar el formato decimal de Qlik",
        expression.operator,
        0,
      );
    return `SAFE_CAST(${emitTextValue(operand, environment)} AS BIGNUMERIC)`;
  };
  const left = numeric(expression.left);
  const right = numeric(expression.right);
  if (!left || !right)
    fail(
      "DUAL_COMPARISON_TYPE_UNKNOWN",
      "La comparación dual requiere componentes numéricos o tipos conocidos en ambos operandos",
      expression.operator,
      0,
    );
  const textLeft = emitTextValue(expression.left, environment);
  const textRight = emitTextValue(expression.right, environment);
  return `CASE WHEN ${left} IS NOT NULL AND ${right} IS NOT NULL THEN ${left} ${operator} ${right} ELSE ${textLeft} ${operator} ${textRight} END`;
}

function emitMixedNumericTextComparison(
  expression: Extract<ExprQlik, { kind: "binary" }>,
  left: string,
  right: string,
  operator: string,
  environment: EntornoExpresionQlik,
): string | undefined {
  const leftKind = comparisonKind(expression.left, environment);
  const rightKind = comparisonKind(expression.right, environment);
  if (!leftKind || !rightKind || leftKind === rightKind) return undefined;
  const numericOnLeft = leftKind === "number";
  const number = numericOnLeft ? left : right;
  const text = numericOnLeft ? right : left;
  const textExpression = numericOnLeft ? expression.right : expression.left;
  // Numeric interpretation in Qlik depends on DecimalSep/ThousandSep. Do not
  // guess about localized values when no exact conversion has been established.
  if (environment.dateFormat && /^DATE /.test(text)) return undefined;
  if (environment.decimalSep && environment.decimalSep !== ".") {
    fail(
      "MIXED_COMPARISON_LOCALE_UNSUPPORTED",
      "La comparación entre texto y número requiere validar el formato decimal de Qlik",
      expression.operator,
      0,
    );
  }
  const compare = (numeric: string, textual: string) =>
    numericOnLeft
      ? `${numeric} ${operator} ${textual}`
      : `${textual} ${operator} ${numeric}`;
  // Explicit conversion avoids GoogleSQL's missing STRING → number coercion.
  // Use BIGNUMERIC, not FLOAT64, so monetary values retain decimal precision.
  const numericText = `SAFE_CAST(${text} AS BIGNUMERIC)`;
  const stringComparison = compare(`CAST(${number} AS STRING)`, text);
  if (textExpression.kind === "string") {
    const literal = textExpression.value.trim();
    // A full 38-digit integer can exceed the BIGNUMERIC range.
    // Keep the text fallback unless conversion is guaranteed to succeed.
    if (/^[+-]?\d{1,37}(?:\.\d{1,38})?$/.test(literal))
      return compare(number, numericText);
  }
  return `CASE WHEN ${numericText} IS NOT NULL THEN ${compare(number, numericText)} ELSE ${stringComparison} END`;
}

function emitLikeCondition(
  expression: Extract<ExprQlik, { kind: "binary" }>,
  environment: EntornoExpresionQlik,
): string {
  const text = emitTextValue(expression.left, environment);
  const predicate = emitirPredicadoComodin(text, expression.right, environment);
  return expression.operator === "not like" ? `NOT (${predicate})` : predicate;
}

export function emitComparisonOperand(
  expression: ExprQlik,
  other: ExprQlik,
  environment: EntornoExpresionQlik,
): string {
  if (expression.kind === "string" && other.kind === "identifier") {
    const fieldType = tipoCampoBigQuery(other.name, environment);
    if (fieldType === "DATE") {
      const iso = parseQlikDateLiteral(expression.value, "YYYY-MM-DD");
      if (iso) return `DATE '${iso}'`;
      const localized = environment.dateFormat
        ? parseQlikDateLiteral(expression.value, environment.dateFormat)
        : undefined;
      if (localized) return `DATE '${localized}'`;
      fail(
        "DATE_COMPARISON_LITERAL_UNSUPPORTED",
        "La comparación DATE requiere una fecha válida en formato ISO o DateFormat soportado",
        "DATE",
        0,
      );
    }
    // A known text/numeric/other field must never acquire a DATE literal
    // solely because a global DateFormat is present. Keep the legacy fallback
    // only when metadata is absent.
    if (!fieldType && environment.dateFormat) {
      const iso = parseQlikDateLiteral(
        expression.value,
        environment.dateFormat,
      );
      if (iso) return `DATE '${iso}'`;
    }
  }
  return emitValue(expression, environment);
}

export function parseQlikDateLiteral(
  value: string,
  format: string,
): string | undefined {
  let year: number;
  let month: number;
  let day: number;
  let match: RegExpMatchArray | null = null;

  if (format === "M/D/YYYY" || format === "MM/DD/YYYY") {
    match = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!match) return undefined;
    month = Number(match[1]);
    day = Number(match[2]);
    year = Number(match[3]);
  } else if (format === "D/M/YYYY" || format === "DD/MM/YYYY") {
    match = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!match) return undefined;
    day = Number(match[1]);
    month = Number(match[2]);
    year = Number(match[3]);
  } else if (format === "YYYY-MM-DD") {
    match = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!match) return undefined;
    year = Number(match[1]);
    month = Number(match[2]);
    day = Number(match[3]);
  } else {
    return undefined;
  }

  if (year < 1 || year > 9999) return undefined;
  // Date.UTC interprets years 0..99 as 1900..1999.
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  )
    return undefined;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function emitComparisonNullCase(
  expression: Extract<ExprQlik, { kind: "binary" }>,
  environment: EntornoExpresionQlik,
): string {
  const left = emitValue(expression.left, environment);
  const right = emitValue(expression.right, environment);
  return `${left} IS NULL AND ${right} IS NULL`;
}

export function emitLogicalCondition(
  expression: Extract<ExprQlik, { kind: "binary" }>,
  environment: EntornoExpresionQlik,
): string {
  const left = emitCondition(expression.left, environment);
  const right = emitCondition(expression.right, environment);
  if (expression.operator === "and") return `(${left} AND ${right})`;
  if (expression.operator === "or") return `(${left} OR ${right})`;
  if (expression.operator === "xor")
    return `((${left}) AND NOT (${right})) OR (NOT (${left}) AND (${right}))`;
  fail(
    "OPERATOR_NOT_RUNTIME_IMPLEMENTED",
    `Operador ${expression.operator} no implementado`,
    expression.operator,
    0,
  );
}

export function emitConcat(
  expression: Extract<ExprQlik, { kind: "binary" }>,
  environment: EntornoExpresionQlik,
): string {
  const parts: ExprQlik[] = [];
  collectConcat(expression, parts);
  const values = parts.map((part) => emitValue(part, environment));
  const allNull = values.map((value) => `${value} IS NULL`).join(" AND ");
  const args = values
    .map((value) => `COALESCE(CAST(${value} AS STRING), '')`)
    .join(", ");
  return `CASE WHEN ${allNull} THEN NULL ELSE CONCAT(${args}) END`;
}

export function collectConcat(expression: ExprQlik, out: ExprQlik[]): void {
  if (expression.kind === "binary" && expression.operator === "&") {
    collectConcat(expression.left, out);
    collectConcat(expression.right, out);
    return;
  }
  out.push(expression);
}
