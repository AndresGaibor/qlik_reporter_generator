interface SimpleSelectItem {
  star?: boolean;
  source?: string;
  alias?: string;
}
interface SimpleSelect {
  table: string;
  items: SimpleSelectItem[];
  complete: boolean;
}

export function parseSimpleSelect(sql: string): SimpleSelect | undefined {
  const cleaned = sql.trim().replace(/;\s*$/, "");
  if (
    /\b(?:WITH|UNION|JOIN|PIVOT|UNPIVOT)\b/i.test(cleaned) ||
    /FROM\s*\(/i.test(cleaned)
  )
    return undefined;
  const match = cleaned.match(
    /^\s*SELECT\s+([\s\S]+?)\s+FROM\s+((?:`[^`]+`|[A-Za-z0-9_]+)(?:\s*\.\s*(?:`[^`]+`|[A-Za-z0-9_]+))*)(?:\s+(?:AS\s+)?[A-Za-z_][A-Za-z0-9_]*)?(?:\s+(?:WHERE|GROUP\s+BY|ORDER\s+BY|QUALIFY|HAVING|LIMIT)\b|\s*$)/i,
  );
  if (!match?.[1] || !match[2]) return undefined;
  const items = splitTopLevel(match[1]).map(parseSelectItem);
  return {
    table: stripTicks(match[2]),
    items,
    complete: items.every((item) =>
      Boolean(item.star || (item.source && item.alias)),
    ),
  };
}

function parseSelectItem(raw: string): SimpleSelectItem {
  const text = raw.trim();
  if (text === "*" || /^[A-Za-z_][A-Za-z0-9_]*\.\*$/.test(text))
    return { star: true };
  const match = text.match(
    /^(?:[A-Za-z_][A-Za-z0-9_]*\.)?(?:`([^`]+)`|([A-Za-z_][A-Za-z0-9_]*))(?:\s+(?:AS\s+)?(?:`([^`]+)`|([A-Za-z_][A-Za-z0-9_]*)))?$/i,
  );
  const source = match?.[1] ?? match?.[2];
  const alias = match?.[3] ?? match?.[4] ?? source;
  return source && alias ? { source: source.trim(), alias: alias.trim() } : {};
}

function splitTopLevel(value: string): string[] {
  const parts: string[] = [];
  let current = "";
  let depth = 0;
  let quote: string | undefined;
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index] as string;
    if (quote) {
      current += char;
      if (char === quote && value[index - 1] !== "\\") quote = undefined;
      continue;
    }
    if (["'", '"', "`"].includes(char)) {
      quote = char;
      current += char;
      continue;
    }
    if (char === "(") depth += 1;
    else if (char === ")") depth = Math.max(0, depth - 1);
    if (char === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else current += char;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

export function stripTicks(value: string): string {
  return value.trim().replace(/`/g, "");
}
