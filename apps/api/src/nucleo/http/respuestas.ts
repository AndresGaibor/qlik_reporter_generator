import { respuestaExitosa, respuestaFallida } from "@qlik/contratos/comun";
import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

export const MENSAJE_ERROR_INTERNO =
  "Ocurrió un error interno. Inténtalo nuevamente.";

const REFERENCIA_VALIDA = /^[A-Za-z0-9._-]{4,64}$/;
const CODIGO_VALIDO = /^[A-Za-z0-9_.-]{1,80}$/;

function tieneCaracteresDeControl(valor: string): boolean {
  for (const caracter of valor) {
    const codigo = caracter.codePointAt(0) ?? 0;
    if ((codigo < 32 && ![9, 10, 13].includes(codigo)) || codigo === 127)
      return true;
  }
  return false;
}

function esTexto(valor: unknown, maximo = 300): valor is string {
  return (
    typeof valor === "string" &&
    valor.length > 0 &&
    valor.length <= maximo &&
    !tieneCaracteresDeControl(valor)
  );
}

function soloTextosSeguros(valor: unknown, profundidad = 0): boolean {
  if (profundidad > 4) return false;
  if (typeof valor === "string") return esTexto(valor, 500);
  if (typeof valor === "number") return Number.isFinite(valor);
  if (typeof valor === "boolean") return true;
  if (Array.isArray(valor))
    return (
      valor.length <= 50 &&
      valor.every((item) => soloTextosSeguros(item, profundidad + 1))
    );
  if (valor && typeof valor === "object")
    return (
      Object.keys(valor).length <= 30 &&
      Object.values(valor).every((item) =>
        soloTextosSeguros(item, profundidad + 1),
      )
    );
  return false;
}

function detallesPublicos(codigo: string, detalles: unknown): unknown {
  if (detalles === undefined) return undefined;
  if (codigo === "EXECUTION_RISK_CONFIRMATION_REQUIRED") {
    const hash = (detalles as { hashDataflowSha256?: unknown })
      ?.hashDataflowSha256;
    return typeof hash === "string" && /^[a-f0-9]{64}$/.test(hash)
      ? { hashDataflowSha256: hash }
      : undefined;
  }
  if (codigo === "PLANTILLA_INCOMPATIBLE") {
    const objeto = detalles as Record<string, unknown>;
    const seguro: Record<string, string> = {};
    if (esTexto(objeto?.tipo, 100)) seguro.tipo = objeto.tipo;
    if (esTexto(objeto?.razon, 300)) seguro.razon = objeto.razon;
    return Object.keys(seguro).length > 0 ? seguro : undefined;
  }
  if (codigo === "VALIDACION" || codigo === "DATOS_INVALIDOS") {
    if (!soloTextosSeguros(detalles)) return undefined;
    const serializado = JSON.stringify(detalles);
    return serializado.length <= 4000 ? detalles : undefined;
  }
  return undefined;
}

export function responderExito<T>(
  c: Context,
  datos: T,
  estado: ContentfulStatusCode = 200,
  meta?: Record<string, unknown>,
) {
  return c.json(respuestaExitosa(datos, meta), estado);
}

export function responderError(
  c: Context,
  mensaje: string,
  estado: ContentfulStatusCode,
  opciones: {
    codigo?: string;
    detalles?: unknown;
    trazaId?: string;
    referencia?: string;
    reintentable?: boolean;
    retryAfterSeconds?: number;
    accionRecomendada?: string;
    /** Solo los mensajes revisados pueden marcarse como públicos. */
    mensajeSeguro?: boolean;
  } = {},
) {
  const esInterno = estado >= 500;
  const mensajePublico = esInterno && opciones.mensajeSeguro === true;
  const mensajeFinal =
    esInterno && !mensajePublico ? MENSAJE_ERROR_INTERNO : mensaje;
  const codigo =
    opciones.codigo && CODIGO_VALIDO.test(opciones.codigo)
      ? opciones.codigo
      : undefined;
  const detalles =
    !esInterno && codigo
      ? detallesPublicos(codigo, opciones.detalles)
      : undefined;
  const referencia =
    opciones.referencia && REFERENCIA_VALIDA.test(opciones.referencia)
      ? opciones.referencia
      : undefined;
  const accionRecomendada =
    !esInterno && esTexto(opciones.accionRecomendada)
      ? opciones.accionRecomendada
      : undefined;
  return c.json(
    respuestaFallida(mensajeFinal, {
      ...opciones,
      codigo,
      detalles,
      referencia,
      accionRecomendada,
      ...(mensajePublico ? { mensajePublico: true } : {}),
    }),
    estado,
  );
}
