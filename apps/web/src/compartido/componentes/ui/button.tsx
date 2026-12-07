import { cn } from "@/compartido/utiles/cn";
import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes, ReactElement, ReactNode } from "react";
import { cloneElement, forwardRef, isValidElement } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "outline" | "ghost" | "destructive" | "link";
  size?: "default" | "sm" | "lg" | "icon";
  asChild?: boolean;
  loading?: boolean;
  children: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = "default",
      size = "default",
      className = "",
      asChild = false,
      loading = false,
      disabled,
      type = "button",
      children,
      ...props
    },
    ref,
  ) {
    const baseStyles =
      "inline-flex items-center justify-center gap-2 rounded-[var(--radius-control)] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50";

    const variantStyles = {
      default:
        "bg-[var(--color-brand-700)] text-white hover:bg-[var(--color-brand-800)] active:bg-[var(--color-brand-800)]",
      outline:
        "border border-[var(--color-line-200)] bg-[var(--color-surface)] text-[var(--color-ink-900)] hover:bg-[var(--color-hover)] hover:border-[var(--color-line-300)]",
      ghost:
        "text-[var(--color-ink-700)] hover:bg-[var(--color-hover)] hover:text-[var(--color-ink-900)]",
      destructive:
        "bg-[var(--color-danger-600)] text-white hover:bg-[var(--color-danger-700)]",
      link: "text-[var(--color-brand-700)] underline-offset-4 hover:underline",
    };

    const sizeStyles = {
      default: "h-10 px-4 py-2 text-label",
      sm: "h-8 px-3 py-1.5 text-label",
      lg: "h-12 px-6 py-2.5 text-label",
      icon: "h-10 w-10 p-0",
    };

    const composedClassName = cn(
      baseStyles,
      variantStyles[variant],
      sizeStyles[size],
      className,
    );

    const contenido = (
      <>
        {loading && (
          <Loader2
            className="h-4 w-4 animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
        )}
        {children}
      </>
    );

    if (asChild && isValidElement(children)) {
      const child = children as ReactElement<{
        className?: string;
        [key: string]: unknown;
      }>;
      return cloneElement(child, {
        className: cn(child.props.className, composedClassName),
        ...props,
        ...(loading ? { "aria-busy": true } : {}),
      });
    }

    return (
      <button
        ref={ref}
        className={composedClassName}
        type={type}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {contenido}
      </button>
    );
  },
);
