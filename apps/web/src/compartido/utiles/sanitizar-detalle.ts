const REGLAS: Array<[RegExp, string]> = [
  [
    /\b(authorization|proxy-authorization|cookie|set-cookie|x-api-key)\b[^\n]*/gi,
    "[cabecera omitida]",
  ],
  [
    /\b(password|passwd|contraseña|token|access_token|refresh_token|api[_-]?key|secret|client[_-]?secret)\b\s*[:=]\s*("[^"]*"|'[^']*'|[^\s,;&]+)/gi,
    "$1=[omitido]",
  ],
  [/\beyJ[\w-]+\.[\w-]+\.[\w-]+\b/g, "[token omitido]"],
  [
    /\b(?:select|insert|update|delete|merge)\b[^\n]*\b(?:from|into|set|values|where|join)\b[^\n]*/gi,
    "[consulta SQL omitida]",
  ],
  [/\b(?:traceback|stack trace)\b[\s\S]*/gi, ""],
  [/\n?\s*at\s+[^\n]+/gi, ""],
  [
    /\/(?:home|Users|root|app|srv|var|opt|tmp|etc|usr)\/[^\s'",;)]+/g,
    "[ruta interna omitida]",
  ],
  [/[A-Za-z]:\\[^\s'",;)]+/g, "[ruta interna omitida]"],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[correo omitido]"],
  [/\b[A-Za-z0-9+/=_-]{32,}\b/g, "[valor omitido]"],
];

/**
 * Prepara un mensaje técnico para mostrarlo al usuario final:
 * elimina credenciales, SQL, trazas, rutas internas y correos.
 */
export function sanitizarDetalleSoporte(valor?: string | null): string {
  if (!valor) return "";
  let texto = valor;
  for (const [patron, reemplazo] of REGLAS) {
    texto = texto.replace(patron, reemplazo);
  }
  texto = texto.replace(/\s+/g, " ").trim();
  if (texto.length > 400) texto = `${texto.slice(0, 400)}…`;
  return texto;
}
