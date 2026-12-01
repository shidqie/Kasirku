"use client";

import React from "react";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, hint, id, className = "", ...props }, ref) => {
    const textareaId = id || React.useId();

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={textareaId}
            className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
          >
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          className={`w-full min-h-[88px] rounded-lg bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 text-sm placeholder:text-slate-400 dark:placeholder:text-zinc-500 p-3.5 border transition-colors focus:outline-none disabled:opacity-50 ${
            error
              ? "border-rose-500 focus:border-rose-600"
              : "border-slate-200 dark:border-zinc-800 focus:border-slate-900 dark:focus:border-zinc-100"
          } ${className}`}
          {...props}
        />
        {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
        {!error && hint && <p className="text-xs text-slate-500 dark:text-zinc-400">{hint}</p>}
      </div>
    );
  }
);

Textarea.displayName = "Textarea";
