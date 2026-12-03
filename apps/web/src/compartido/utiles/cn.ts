export type Clase = string | false | null | undefined;

/**
 * Une clases condicionales. No resuelve conflictos de Tailwind: las variantes de
 * los componentes compartidos deben declarar sus clases de forma explícita.
 */
export function cn(...clases: Clase[]): string {
  return clases.filter(Boolean).join(" ");
}
