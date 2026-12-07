import { parsearExpresionQlik } from "./expresiones-qlik.js";
import type { ExprQlik } from "./expresiones-qlik.js";
import type { MetadataCampoIRVNext, RelacionVNext } from "./ir.js";

const NUMERIC_TYPES = new Set(["INT64", "FLOAT64", "NUMERIC", "BIGNUMERIC"]);

export function inferirExpresion(
  expression: string,
  input?: Readonly<Record<string, MetadataCampoIRVNext>>,
  dualComponents?: RelacionVNext["dualComponents"],
): MetadataCampoIRVNext | undefined {
  let ast: ExprQlik;
  try {
    ast = parsearExpresionQlik(expression);
  } catch {
    return undefined;
  }
  const infer = (node: ExprQlik): MetadataCampoIRVNext | undefined => {
    if (node.kind === "identifier") return lookup(input, node.name);
    if (node.kind === "number") {
      if (!/^\d+$/.test(node.raw)) return { type: "FLOAT64", mode: "REQUIRED" };
      // GoogleSQL integer literals outside INT64 cannot be assumed INT64.
      if (BigInt(node.raw) > 9223372036854775807n) return undefined;
      return { type: "INT64", mode: "REQUIRED" };
    }
    if (node.kind === "string") return { type: "STRING", mode: "REQUIRED" };
    if (node.kind === "unary") {
      if (["not", "bitnot"].includes(node.operator))
        return { type: "INT64", mode: "NULLABLE" };
      return inferNumericOperand(node.operand);
    }
    if (node.kind === "binary") {
      if (node.operator === "&") return { type: "STRING", mode: "NULLABLE" };
      if (!["+", "-", "*", "/"].includes(node.operator))
        return { type: "INT64", mode: "NULLABLE" };
      return mergeNumeric(
        inferNumericOperand(node.left),
        inferNumericOperand(node.right),
        node.operator === "/",
      );
    }
    if (node.kind !== "call") return undefined;
    const name = node.name.toLowerCase();
    if (
      [
        "year",
        "day",
        "week",
        "weekyear",
        "quarter",
        "hour",
        "minute",
        "second",
        "len",
        "index",
        "match",
        "mixmatch",
        "wildmatch",
        "matchregex",
        "matchregexi",
        "isnull",
        "count",
        "numericcount",
        "textcount",
      ].includes(name)
    )
      return { type: "INT64", mode: "NULLABLE" };
    if (
      [
        "upper",
        "lower",
        "capitalize",
        "trim",
        "ltrim",
        "rtrim",
        "left",
        "right",
        "mid",
        "replace",
        "keepchar",
        "purgechar",
        "month",
        "date",
        "makedate",
        "timestamp",
        "dual",
        "text",
        "num",
        "money",
        "weekday",
        "maketime",
      ].includes(name)
    )
      return { type: "STRING", mode: "NULLABLE" };
    if (["if", "pick", "coalesce"].includes(name)) {
      const branches = name === "coalesce" ? node.args : node.args.slice(1);
      const nonNull = branches.filter(
        (branch) =>
          !(branch.kind === "call" && branch.name.toLowerCase() === "null"),
      );
      const types = nonNull.map(infer);
      const first = types[0];
      // Only infer homogeneous branches; CASE supertypes of mixed literals
      // and expressions require a more complete physical type checker.
      if (
        first &&
        first.mode !== "REPEATED" &&
        types.every(
          (type) =>
            type && type.mode !== "REPEATED" && type.type === first.type,
        )
      )
        return { type: first.type, mode: "NULLABLE" };
      return undefined;
    }
    if (["sum", "min", "max", "avg"].includes(name)) {
      const arg = node.args[0];
      if (!arg) return undefined;
      // Conditional and dual calls can lower to a different numeric type.
      // Until their numeric component is inferred, do not claim a type.
      if (
        arg.kind === "call" &&
        [
          "if",
          "pick",
          "coalesce",
          "month",
          "date",
          "timestamp",
          "dual",
        ].includes(arg.name.toLowerCase())
      )
        return undefined;
      const known =
        arg.kind === "identifier" ? lookup(input, arg.name) : undefined;
      if (arg.kind === "identifier" && dualComponents?.[arg.name])
        return undefined;
      const type = known ? inferNumericOperand(arg) : infer(arg);
      if (!type || !NUMERIC_TYPES.has(type.type) || type.mode === "REPEATED")
        return undefined;
      return {
        type: name === "avg" && type.type === "INT64" ? "FLOAT64" : type.type,
        mode: "NULLABLE",
      };
    }
    return undefined;
  };
  const inferNumericOperand = (
    node: ExprQlik,
  ): MetadataCampoIRVNext | undefined => {
    if (node.kind === "identifier") {
      if (dualComponents?.[node.name]) return undefined;
      const meta = lookup(input, node.name);
      if (!meta || meta.mode === "REPEATED") return undefined;
      const type = canonicalNumeric(meta.type);
      if (type) return { ...meta, type };
      if (
        ["STRING", "DATE", "DATETIME", "TIMESTAMP", "TIME"].includes(meta.type)
      )
        return { type: "BIGNUMERIC", mode: "NULLABLE" };
      return undefined;
    }
    // A formatted call can emit a numeric component of a different type.
    if (node.kind === "call" || node.kind === "string") return undefined;
    return infer(node);
  };
  return infer(ast);
}

function canonicalNumeric(type: string): string | undefined {
  const normalized = type.toUpperCase();
  if (normalized === "INTEGER") return "INT64";
  if (normalized === "FLOAT") return "FLOAT64";
  if (normalized === "DECIMAL") return "NUMERIC";
  if (normalized === "BIGDECIMAL") return "BIGNUMERIC";
  return NUMERIC_TYPES.has(normalized) ? normalized : undefined;
}

function lookup(
  input: Readonly<Record<string, MetadataCampoIRVNext>> | undefined,
  name: string,
): MetadataCampoIRVNext | undefined {
  if (!input) return undefined;
  const key = Object.keys(input).find(
    (candidate) => candidate.toLowerCase() === name.toLowerCase(),
  );
  return input[name] ?? (key ? input[key] : undefined);
}

function mergeNumeric(
  left?: MetadataCampoIRVNext,
  right?: MetadataCampoIRVNext,
  division = false,
): MetadataCampoIRVNext | undefined {
  if (!left || !right || left.mode === "REPEATED" || right.mode === "REPEATED")
    return undefined;
  const a = canonicalNumeric(left.type);
  const b = canonicalNumeric(right.type);
  if (!a || !b) return undefined;
  // Avoid claiming a physical type for mixed exact/approximate expressions;
  // BigQuery also applies special coercion rules to literals.
  if (a !== b && (a === "FLOAT64" || b === "FLOAT64")) return undefined;
  const types = new Set([a, b]);
  const type =
    types.has("FLOAT64") || (division && a === "INT64" && b === "INT64")
      ? "FLOAT64"
      : types.has("BIGNUMERIC")
        ? "BIGNUMERIC"
        : types.has("NUMERIC")
          ? "NUMERIC"
          : "INT64";
  return {
    type,
    mode:
      left.mode === "REQUIRED" && right.mode === "REQUIRED"
        ? "REQUIRED"
        : "NULLABLE",
  };
}
