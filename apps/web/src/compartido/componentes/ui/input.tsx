import { cn } from "@/compartido/utiles/cn";
import type { InputHTMLAttributes } from "react";
import { forwardRef } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalido?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className = "", invalido = false, ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      aria-invalid={invalido || undefined}
      className={cn(
        "h-10 w-full rounded-[var(--radius-control)] border border-line-200 bg-surface px-3 text-label text-ink-900 outline-none transition placeholder:text-ink-500 focus:border-brand-600 focus:ring-2 focus:ring-brand-100 disabled:cursor-not-allowed disabled:opacity-60",
        invalido &&
          "border-danger-600 focus:border-danger-600 focus:ring-danger-200",
        className,
      )}
      {...props}
    />
  );
});
