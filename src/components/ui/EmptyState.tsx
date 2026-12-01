import React from "react";
import { Inbox } from "lucide-react";

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#141417] p-8 text-center flex flex-col items-center justify-center gap-3">
      <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-400 dark:text-zinc-500 flex items-center justify-center">
        {icon || <Inbox className="w-5 h-5" />}
      </div>
      <div className="space-y-1 max-w-xs">
        <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">{title}</p>
        {description && (
          <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">{description}</p>
        )}
      </div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}
