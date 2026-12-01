"use client";

import React, { useLayoutEffect, useRef, useState } from "react";

export interface CurrencyInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> {
  label?: string;
  error?: string;
  hint?: string;
  value: number;
  onChange: (value: number) => void;
}

function formatDigits(num: number): string {
  if (!Number.isFinite(num) || num <= 0) return "";
  return Math.floor(num).toLocaleString("id-ID");
}

export const CurrencyInput = React.forwardRef<HTMLInputElement, CurrencyInputProps>(
  ({ label, error, hint, value, onChange, id, className = "", disabled, ...props }, ref) => {
    const inputId = id || React.useId();
    const innerRef = useRef<HTMLInputElement | null>(null);
    const caretDigitsBeforeRef = useRef<number | null>(null);
    const [display, setDisplay] = useState<string>(() => formatDigits(value));

    // Sync external value changes
    React.useEffect(() => {
      const formatted = formatDigits(value);
      setDisplay(formatted);
    }, [value]);

    // Restore caret position after formatting
    useLayoutEffect(() => {
      const el = innerRef.current;
      const targetDigits = caretDigitsBeforeRef.current;
      if (!el || targetDigits === null) return;
      caretDigitsBeforeRef.current = null;

      let seen = 0;
      let pos = 0;
      while (pos < display.length && seen < targetDigits) {
        if (/\d/.test(display[pos])) seen++;
        pos++;
      }
      try {
        el.setSelectionRange(pos, pos);
      } catch {
        // ignore if element is not focusable
      }
    }, [display]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value;
      const selStart = e.target.selectionStart ?? raw.length;
      const digitsBefore = raw.slice(0, selStart).replace(/\D/g, "").length;
      caretDigitsBeforeRef.current = digitsBefore;

      const digitsOnly = raw.replace(/\D/g, "");
      const numeric = digitsOnly ? parseInt(digitsOnly, 10) : 0;
      setDisplay(formatDigits(numeric));
      onChange(numeric);
    };

    const setRefs = (node: HTMLInputElement | null) => {
      innerRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) (ref as React.MutableRefObject<HTMLInputElement | null>).current = node;
    };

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
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 dark:text-zinc-400 pointer-events-none select-none">
            Rp
          </span>
          <input
            ref={setRefs}
            id={inputId}
            type="text"
            inputMode="numeric"
            value={display}
            onChange={handleChange}
            disabled={disabled}
            placeholder="0"
            className={`w-full min-h-[44px] h-11 rounded-lg bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 text-sm font-mono tabular-nums placeholder:text-slate-400 dark:placeholder:text-zinc-500 pl-10 pr-3.5 border transition-colors focus:outline-none disabled:opacity-50 ${
              error
                ? "border-rose-500 focus:border-rose-600"
                : "border-slate-200 dark:border-zinc-800 focus:border-slate-900 dark:focus:border-zinc-100"
            } ${className}`}
            {...props}
          />
        </div>
        {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
        {!error && hint && <p className="text-xs text-slate-500 dark:text-zinc-400">{hint}</p>}
      </div>
    );
  }
);

CurrencyInput.displayName = "CurrencyInput";
