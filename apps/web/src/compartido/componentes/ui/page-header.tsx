import { cn } from "@/compartido/utiles/cn";
import type { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  /** Sin separador inferior ni margen propio; el título baja a 24 px. */
  compacto?: boolean;
  /** Mantiene la barra de acciones en una segunda línea. */
  accionesEnSegundaLinea?: boolean;
}

export function PageHeader({
  title,
  description,
  actions,
  compacto = false,
  accionesEnSegundaLinea = false,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-col items-start justify-between gap-4 sm:gap-6",
        !accionesEnSegundaLinea && "sm:flex-row",
        !compacto && "mb-6 border-b border-line-200 pb-5",
      )}
    >
      <div className="min-w-0 flex-1">
        <h1
          className={cn(
            "font-display font-semibold tracking-tight text-ink-900",
            compacto ? "text-[24px] leading-8" : "text-page-title",
          )}
        >
          {title}
        </h1>
        {description && (
          <p className="mt-1 max-w-3xl text-sm leading-6 text-ink-500">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div
          data-page-actions
          className={`flex w-full shrink-0 flex-wrap items-center gap-2 sm:justify-end ${
            accionesEnSegundaLinea ? "" : "sm:w-auto"
          }`}
        >
          {actions}
        </div>
      )}
    </header>
  );
}
