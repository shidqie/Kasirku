"use client";

import React from "react";
import { Check } from "lucide-react";

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
}

export function Switch({ checked, onChange, label, description, disabled }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="w-full min-h-[44px] flex items-center justify-between gap-3 text-left disabled:opacity-50 cursor-pointer"
    >
      {(label || description) && (
        <div className="space-y-0.5">
          {label && <div className="text-sm font-medium text-slate-900 dark:text-zinc-100">{label}</div>}
          {description && <div className="text-xs text-slate-500 dark:text-zinc-400">{description}</div>}
        </div>
      )}
      <span
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
          checked ? "bg-[var(--primary,#DC2626)]" : "bg-slate-200 dark:bg-zinc-700"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
            checked ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </span>
    </button>
  );
}

export interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
}

export function Checkbox({ checked, onChange, label, disabled }: CheckboxProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="min-h-[44px] inline-flex items-center gap-2.5 text-left disabled:opacity-50 cursor-pointer"
    >
      <span
        className={`w-5 h-5 rounded flex items-center justify-center border transition-colors ${
          checked
            ? "bg-[var(--primary,#DC2626)] border-[var(--primary,#DC2626)] text-white"
            : "bg-white dark:bg-zinc-900 border-slate-300 dark:border-zinc-700"
        }`}
      >
        {checked && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
      </span>
      {label && <span className="text-sm text-slate-700 dark:text-zinc-300">{label}</span>}
    </button>
  );
}
