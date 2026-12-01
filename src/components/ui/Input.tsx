"use client";

import React from "react";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, leftIcon, rightIcon, id, className = "", ...props }, ref) => {
    const inputId = id || React.useId();

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
          >
            {label}
          </label>
        )}
        <div className="relative">
          {leftIcon && (
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500 pointer-events-none">
              {leftIcon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            className={`w-full min-h-[44px] h-11 rounded-lg bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 text-sm placeholder:text-slate-400 dark:placeholder:text-zinc-500 border transition-colors focus:outline-none disabled:opacity-50 disabled:bg-slate-50 dark:disabled:bg-zinc-900/50 ${
              error
                ? "border-rose-500 focus:border-rose-600"
                : "border-slate-200 dark:border-zinc-800 focus:border-slate-900 dark:focus:border-zinc-100"
            } ${leftIcon ? "pl-10" : "px-3.5"} ${rightIcon ? "pr-10" : "pr-3.5"} ${className}`}
            {...props}
          />
          {rightIcon && (
            <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500">
              {rightIcon}
            </span>
          )}
        </div>
        {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
        {!error && hint && <p className="text-xs text-slate-500 dark:text-zinc-400">{hint}</p>}
      </div>
    );
  }
);

Input.displayName = "Input";
