import React from "react";

export type BadgeVariant = "neutral" | "primary" | "success" | "warning" | "danger";

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  neutral: "bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300",
  primary:
    "bg-[var(--primary-light,#FEE2E2)] text-[var(--primary-active,#991B1B)] dark:bg-zinc-800 dark:text-zinc-100",
  success: "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400",
  warning: "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400",
  danger: "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400",
};

export function Badge({
  variant = "neutral",
  className = "",
  children,
}: {
  variant?: BadgeVariant;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${BADGE_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
