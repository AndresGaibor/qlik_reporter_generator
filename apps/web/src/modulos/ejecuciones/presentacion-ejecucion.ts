import type { EstadoEjecucion } from "@reportes/contratos/ejecuciones";

export type TonoEstado = "neutral" | "advertencia" | "info" | "exito" | "error";

export function presentarEstadoEjecucion(estado: EstadoEjecucion): {
  etiqueta: string;
  tono: TonoEstado;
} {
  const estados: Record<
    EstadoEjecucion,
    { etiqueta: string; tono: TonoEstado }
  > = {
    pendiente: { etiqueta: "En espera", tono: "advertencia" },
    procesando: { etiqueta: "Generando archivos", tono: "info" },
    cancelando: { etiqueta: "Cancelando ejecución", tono: "advertencia" },
    cancelada: { etiqueta: "Cancelada", tono: "neutral" },
    completada: { etiqueta: "Lista para descargar", tono: "exito" },
    fallida: { etiqueta: "No se pudo completar", tono: "error" },
  };
  return estados[estado];
}

export function formatearCostoMicros(
  valor: string,
  minimoDecimales = 2,
): string {
  const micros = BigInt(valor);
  const negativo = micros < 0n;
  const absoluto = negativo ? -micros : micros;
  const enteros = absoluto / 1_000_000n;
  const resto = (absoluto % 1_000_000n).toString().padStart(6, "0");
  const fraccion = resto.replace(/0+$/, "").padEnd(minimoDecimales, "0");
  const parteEntera = enteros.toLocaleString("es-EC");
  return `${negativo ? "-" : ""}$${parteEntera}${fraccion ? `,${fraccion}` : ""}`;
}

export function formatearBytes(valor: string | number): string {
  const numero = typeof valor === "number" ? valor : Number(BigInt(valor));
  if (numero < 1024) return `${numero.toLocaleString("es-EC")} B`;
  if (numero < 1024 ** 2) return `${(numero / 1024).toFixed(1)} KiB`;
  if (numero < 1024 ** 3) return `${(numero / 1024 ** 2).toFixed(1)} MiB`;
  return `${(numero / 1024 ** 3).toFixed(2)} GiB`;
}

export function formatearFilas(valor: string | null): string {
  if (valor === null) return "Pendiente";
  return BigInt(valor).toLocaleString("es-EC");
}
