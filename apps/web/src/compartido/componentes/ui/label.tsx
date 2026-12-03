import { cn } from "@/compartido/utiles/cn";
import type { LabelHTMLAttributes } from "react";

export function Label({
  className = "",
  children,
  ...props
}: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: primitiva reutilizable; el consumidor aporta htmlFor.
    <label
      className={cn("text-label font-medium text-ink-700", className)}
      {...props}
    >
      {children}
    </label>
  );
}
