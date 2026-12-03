import { cn } from "@/compartido/utiles/cn";
import type { ReactNode } from "react";

export type BadgeVariant =
  | "neutral"
  | "success"
  | "warning"
  | "danger"
  | "info";

const VARIANTES: Record<BadgeVariant, string> = {
  neutral: "border-line-200 bg-app text-ink-600",
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  danger: "border-red-200 bg-red-50 text-red-700",
  info: "border-brand-200 bg-brand-50 text-brand-800",
};

export function Badge({
  variant = "neutral",
  icono,
  children,
  className = "",
}: {
  variant?: BadgeVariant;
  icono?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold",
        VARIANTES[variant],
        className,
      )}
    >
      {icono}
      {children}
    </span>
  );
}
