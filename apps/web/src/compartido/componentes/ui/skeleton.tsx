import { cn } from "@/compartido/utiles/cn";
import type { ReactNode } from "react";

export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "block animate-pulse rounded bg-line-200 motion-reduce:animate-none",
        className,
      )}
    />
  );
}
