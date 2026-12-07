interface TokenSql {
  text: string;
  start: number;
  end: number;
  kind: "word" | "identifier" | "literal" | "symbol";
}

function tokensSql(sql: string): TokenSql[] {
  const tokens: TokenSql[] = [];
  let i = 0;
  while (i < sql.length) {
    const start = i;
    const char = sql[i];
    if (/\s/.test(char)) {
      i++;
      continue;
    }
    if (sql.startsWith("--", i) || char === "#") {
      while (i < sql.length && !/[\r\n]/.test(sql[i])) i++;
      continue;
    }
    if (sql.startsWith("/*", i)) {
      const end = sql.indexOf("*/", i + 2);
      if (end < 0) throw new Error("SQL: comentario sin cerrar");
      i = end + 2;
      continue;
    }
    let kind: TokenSql["kind"] = "symbol";
    if (char === "'" || char === '"' || char === "`") {
      kind = char === "`" ? "identifier" : "literal";
      const quote =
        char !== "`" && sql.startsWith(char.repeat(3), i)
          ? char.repeat(3)
          : char;
      i += quote.length;
      let closed = false;
      while (i < sql.length) {
        if (sql[i] === "\\") {
          i += 2;
          continue;
        }
        if (sql.startsWith(quote, i)) {
          i += quote.length;
          closed = true;
          break;
        }
        i++;
      }
      if (!closed) throw new Error("SQL: literal o identificador sin cerrar");
    } else if (/[A-Za-z_0-9]/.test(char)) {
      kind = "word";
      while (i < sql.length && /[A-Za-z_0-9$-]/.test(sql[i])) i++;
    } else i++;
    tokens.push({ text: sql.slice(start, i), start, end: i, kind });
  }
  return tokens;
}

const esPalabra = (token: TokenSql | undefined, word: string) =>
  token?.kind === "word" && token.text.toUpperCase() === word;

/** Guard against multiple statements, without confusing literals/comments with SQL. BigQuery dry-run remains mandatory. */
export function normalizarConsultaUnica(sql: string): string {
  const tokens = tokensSql(sql);
  if (!esPalabra(tokens[0], "SELECT") && !esPalabra(tokens[0], "WITH"))
    throw new Error("El SQL fuente debe iniciar con SELECT o WITH");
  const separators = tokens.filter(
    (token) => token.kind === "symbol" && token.text === ";",
  );
  if (
    separators.length > 1 ||
    (separators.length === 1 && separators[0] !== tokens.at(-1))
  )
    throw new Error("El SQL fuente debe ser una sola consulta SELECT");
  // Trim trailing comments as well, so a final line comment cannot swallow the export terminator.
  const last = separators.length ? tokens.at(-2) : tokens.at(-1);
  return sql.slice(0, last?.end).trim();
}

export interface AlcanceFuentesSql {
  projectId: string;
  dataset: string;
  /** Additional project.dataset pairs. Undefined keeps existing IAM-based cross-project support. */
  datasetsPermitidos?: readonly string[];
}

/** Resolves physical table references of native SELECTs, never string/comment contents. */
export function resolverFuentesSql(sql: string, scope: AlcanceFuentesSql) {
  const normalized = normalizarConsultaUnica(sql);
  const tokens = tokensSql(normalized);
  const tables = new Set<string>();
  const replacements: { start: number; end: number; value: string }[] = [];
  const ctes = new Set<string>();
  const cteEnds = new Map<number, string>();
  // Top-level WITH aliases. For nested/recursive CTEs require an explicit review instead of guessing scope.
  if (esPalabra(tokens[0], "WITH")) {
    if (esPalabra(tokens[1], "RECURSIVE"))
      throw new Error(
        "SQL: WITH RECURSIVE requiere validación explícita de fuentes",
      );
    let pos = 1;
    while (pos < tokens.length) {
      const alias = tokens[pos];
      if (
        !alias ||
        !esPalabra(tokens[pos + 1], "AS") ||
        tokens[pos + 2]?.text !== "("
      )
        throw new Error("SQL: CTE nativa no reconocida");
      // Register visibility only after the definition, below (at the closing parenthesis).
      let depth = 1;
      let end = pos + 3;
      for (; end < tokens.length && depth; end++) {
        if (tokens[end].kind !== "symbol") continue;
        if (tokens[end].text === "(") depth++;
        if (tokens[end].text === ")") depth--;
      }
      if (depth) throw new Error("SQL: CTE sin cerrar");
      const name = alias.text.replace(/^`|`$/g, "").toLowerCase();
      cteEnds.set(end - 1, name);
      if (tokens[end]?.text !== ",") break;
      pos = end + 1;
    }
  }
  const selectDepths = new Set<number>();
  const fromDepths = new Set<number>();
  const seenFrom = new Set<number>();
  let depth = 0;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (cteEnds.has(i)) ctes.add(cteEnds.get(i) as string);
    if (t.kind === "symbol" && t.text === "(") {
      depth++;
      continue;
    }
    if (t.kind === "symbol" && t.text === ")") {
      selectDepths.delete(depth);
      fromDepths.delete(depth);
      seenFrom.delete(depth);
      depth--;
      continue;
    }
    if (i !== 0 && esPalabra(t, "WITH") && !esPalabra(tokens[i + 1], "OFFSET"))
      throw new Error(
        "SQL: WITH anidado requiere validación explícita de fuentes",
      );
    if (esPalabra(t, "SELECT")) {
      selectDepths.add(depth);
      fromDepths.delete(depth);
      seenFrom.delete(depth);
    }
    if (!selectDepths.has(depth)) continue;
    if (
      t.kind === "word" &&
      /^(WHERE|GROUP|HAVING|QUALIFY|ORDER|LIMIT|UNION|INTERSECT|EXCEPT|WINDOW)$/i.test(
        t.text,
      )
    )
      fromDepths.delete(depth);
    const isFrom =
      esPalabra(t, "FROM") &&
      !seenFrom.has(depth) &&
      !esPalabra(tokens[i - 1], "DISTINCT");
    const isJoin = esPalabra(t, "JOIN") && fromDepths.has(depth);
    const isComma =
      t.kind === "symbol" && t.text === "," && fromDepths.has(depth);
    if (!isFrom && !isJoin && !isComma) continue;
    if (isFrom) {
      fromDepths.add(depth);
      seenFrom.add(depth);
    }
    const first = tokens[i + 1];
    if (!first) throw new Error("SQL: fuente sin identificador");
    if (first.text === "(" && first.kind === "symbol") {
      if (!esPalabra(tokens[i + 2], "SELECT"))
        throw new Error("SQL: fuente relacional anidada no reconocida");
      continue;
    }
    if (esPalabra(first, "UNNEST") && tokens[i + 2]?.text === "(") continue;
    if (first.kind !== "word" && first.kind !== "identifier")
      throw new Error("SQL: fuente no reconocida");
    let j = i + 1;
    let name = first.text.replace(/^`|`$/g, "");
    while (
      tokens[j + 1]?.text === "." &&
      ["word", "identifier"].includes(tokens[j + 2]?.kind ?? "")
    ) {
      j += 2;
      name += `.${tokens[j].text.replace(/^`|`$/g, "")}`;
    }
    if (tokens[j + 1]?.text === "(")
      throw new Error(
        "SQL: funciones de tabla nativas requieren validación explícita",
      );
    if (!name.includes(".") && ctes.has(name.toLowerCase())) {
      i = j;
      continue;
    }
    const parts = name.split(".");
    if (
      parts.length > 3 ||
      parts.some((part) => !/^[A-Za-z0-9_-]+$/.test(part))
    )
      throw new Error("SQL: identificador de tabla no soportado");
    const project = parts.length === 3 ? parts[0] : scope.projectId;
    const dataset = parts.length >= 2 ? parts.at(-2) : scope.dataset;
    const table = parts.at(-1);
    if (
      !project ||
      !dataset ||
      !table ||
      ![project, dataset, table].every((part) => /^[A-Za-z0-9_-]+$/.test(part))
    )
      throw new Error(
        "BigQuery: configuración o identificador de tabla inválido",
      );
    const pair = `${project}.${dataset}`;
    if (
      scope.datasetsPermitidos !== undefined &&
      pair !== `${scope.projectId}.${scope.dataset}` &&
      !scope.datasetsPermitidos.includes(pair)
    )
      throw new Error(
        "BIGQUERY_FUENTE_FUERA_DE_ALCANCE: dataset no autorizado",
      );
    if (
      parts.length === 2 &&
      scope.datasetsPermitidos === undefined &&
      dataset !== scope.dataset
    )
      throw new Error(
        "FuenteBigQuery: dataset no configurado; utiliza una referencia totalmente calificada",
      );
    const qualified = `${pair}.${table}`;
    tables.add(qualified);
    replacements.push({
      start: first.start,
      end: tokens[j].end,
      value: `\`${qualified}\``,
    });
    i = j;
  }
  let result = normalized;
  for (const replacement of replacements.reverse())
    result =
      result.slice(0, replacement.start) +
      replacement.value +
      result.slice(replacement.end);
  return { sql: result, tables: [...tables] };
}
