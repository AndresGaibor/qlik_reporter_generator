import { emitTextValue } from "./core-valores.js";
import type { EntornoExpresionQlik, ExprQlik } from "./tipos.js";
import { convertirPatronComodinARegex, quoteString } from "./utilidades.js";

/** Qlik uses * and ?, not SQL's % and _. Preserve the legacy regex semantics
 * for dynamic/complex patterns; never interpret literal SQL wildcard symbols. */
export function emitirPredicadoComodin(
  text: string,
  expression: ExprQlik,
  environment: EntornoExpresionQlik,
  insensitive = false,
): string {
  const target = insensitive ? `LOWER(${text})` : text;
  if (expression.kind === "string") {
    const value = insensitive
      ? expression.value.toLowerCase()
      : expression.value;
    // Simple * patterns: preserve the previous anchored RE2 behavior on newlines.
    // LIKE can reject NULL operands, so IF short-circuits before evaluating it.
    if (!value.includes("?") && !value.includes("\n")) {
      if (!value.includes("*")) return `${target} = ${quoteString(value)}`;
      const pattern = value.replace(/[\\%_]/g, "\\$&").replace(/\*/g, "%");
      return `IF(${target} IS NULL, NULL, (${target} LIKE ${quoteString(pattern)} AND STRPOS(${target}, ${quoteString("\n")}) = 0))`;
    }
    return `REGEXP_CONTAINS(${target}, ${quoteString(`^(?:${convertirPatronComodinARegex(value)})$`)})`;
  }
  const raw = emitTextValue(expression, environment);
  const base = insensitive ? `LOWER(${raw})` : raw;
  const escaped = `REGEXP_REPLACE(${base}, r'([\\\\.^$|(){}\\[\\]+*?])', r'\\\\\\1')`;
  const stars = `REGEXP_REPLACE(${escaped}, r'\\\\\\*', '.*')`;
  const pattern = `CONCAT('^(?:', REGEXP_REPLACE(${stars}, r'\\\\\\?', '.'), ')$')`;
  return `REGEXP_CONTAINS(${target}, ${pattern})`;
}
