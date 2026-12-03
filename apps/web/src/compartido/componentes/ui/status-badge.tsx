import type { ReactNode } from "react";
import { Badge, type BadgeVariant } from "./badge";

export type StatusTone = "exito" | "error" | "progreso" | "neutral";

const TONO_A_VARIANTE: Record<StatusTone, BadgeVariant> = {
  exito: "success",
  error: "danger",
  progreso: "warning",
  neutral: "neutral",
};

export function StatusBadge({
  tono,
  etiqueta,
  icono,
  className,
}: {
  tono: StatusTone;
  etiqueta: string;
  icono?: ReactNode;
  className?: string;
}) {
  return (
    <Badge
      variant={TONO_A_VARIANTE[tono]}
      icono={icono}
      className={className}
    >
      {etiqueta}
    </Badge>
  );
}
