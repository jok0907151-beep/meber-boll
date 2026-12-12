import * as React from "react";
import { cn } from "@/lib/utils";

type BadgeVariant = "green" | "blue" | "amber" | "red" | "slate";

const styles: Record<BadgeVariant, string> = {
  green: "bg-accent-green text-primary-dark",
  blue: "bg-accent-blue text-secondary",
  amber: "bg-amber-100 text-amber-800",
  red: "bg-red-100 text-danger",
  slate: "bg-slate-100 text-slate-700",
};

export function Badge({
  className,
  variant = "slate",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3 py-1 text-xs font-bold",
        styles[variant],
        className
      )}
      {...props}
    />
  );
}
