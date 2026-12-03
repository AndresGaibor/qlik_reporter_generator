import { cn } from "@/compartido/utiles/cn";
import type { SelectHTMLAttributes } from "react";
import { forwardRef } from "react";

export const Select = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement>
>(function Select({ className = "", children, ...props }, ref) {
  return (
    <select
      ref={ref}
      className={cn(
        "h-10 rounded-[var(--radius-control)] border border-line-200 bg-surface px-3 text-label text-ink-800 outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-100 disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
});
