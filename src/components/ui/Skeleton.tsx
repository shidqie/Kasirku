import React from "react";

export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-lg bg-slate-200/80 dark:bg-zinc-800 ${className}`}
      aria-hidden="true"
    />
  );
}
