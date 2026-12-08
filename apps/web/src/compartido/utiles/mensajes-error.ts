const PATRON_REFERENCIA =
  /referencia|reference|tabla|table|columna|column|dataset/i;
const PATRON_INVALIDO = /inválid|invalid|no existe|not found|missing|unknown/i;

export function mensajeOperativo(
  mensaje: string | null,
  alternativo = "No se pudo completar la ejecución.",
): string {
  if (
    mensaje &&
    PATRON_REFERENCIA.test(mensaje) &&
    PATRON_INVALIDO.test(mensaje)
  ) {
    return "La consulta contiene una referencia que no es válida.";
  }
  return alternativo;
}
