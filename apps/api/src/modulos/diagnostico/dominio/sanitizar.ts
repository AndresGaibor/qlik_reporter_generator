const CLAVES_PROHIBIDAS: Record<string, true> = {
  authorization: true,
  cookie: true,
  "set-cookie": true,
  password: true,
  contrasena: true,
  contraseña: true,
  clientsecret: true,
  client_secret: true,
  secret: true,
  secreto: true,
  token: true,
  accesstoken: true,
  access_token: true,
  refreshtoken: true,
  refresh_token: true,
  verifier: true,
  codeverifier: true,
  code_verifier: true,
  sql: true,
  stack: true,
  cause: true,
  body: true,
  cuerpo: true,
  signedurl: true,
  signed_url: true,
  urlfirmada: true,
};

const CLAVE_TOKEN = /(token|secret|secreto|password|authorization|cookie)/i;
const LIMITE_TEXTO = 500;
const LIMITE_PROFUNDIDAD = 4;
const LIMITE_ARRAY = 25;
const LIMITE_CLAVES = 40;

export function sanitizarDetalle(valor: unknown): unknown {
  return sanitizar(valor, 0);
}

function sanitizar(valor: unknown, profundidad: number): unknown {
  if (valor === null || valor === undefined) return null;
  if (typeof valor === "string") return sanitizarTexto(valor);
  if (typeof valor === "number" || typeof valor === "boolean") return valor;
  if (profundidad >= LIMITE_PROFUNDIDAD) return "[omitido]";
  if (Array.isArray(valor)) {
    return valor
      .slice(0, LIMITE_ARRAY)
      .map((item) => sanitizar(item, profundidad + 1));
  }
  if (typeof valor === "object") {
    const entrada = valor as Record<string, unknown>;
    const salida: Record<string, unknown> = {};
    for (const [clave, contenido] of Object.entries(entrada).slice(
      0,
      LIMITE_CLAVES,
    )) {
      const normalizada = clave.toLowerCase();
      if (CLAVES_PROHIBIDAS[normalizada] || CLAVE_TOKEN.test(normalizada)) {
        salida[clave] = "[redactado]";
        continue;
      }
      salida[clave] = sanitizar(contenido, profundidad + 1);
    }
    return salida;
  }
  return "[omitido]";
}

function sanitizarTexto(texto: string): string {
  const sinConsulta = texto.replace(/\?[^\s]*/g, "?[redactado]");
  return sinConsulta.length > LIMITE_TEXTO
    ? `${sinConsulta.slice(0, LIMITE_TEXTO)}…`
    : sinConsulta;
}
