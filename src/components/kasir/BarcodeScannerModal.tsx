"use client";

import { useState } from "react";
import { X, Volume2 } from "lucide-react";
import { BarcodeScanner } from "./BarcodeScanner";

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanSuccess: (barcode: string) => void;
}

export function BarcodeScannerModal({
  isOpen,
  onClose,
  onScanSuccess,
}: BarcodeScannerModalProps) {
  const [lastScanned, setLastScanned] = useState<string | null>(null);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#141417] rounded-t-2xl sm:rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-[#E2E8F0] dark:border-zinc-800 flex flex-col"
      >
        {/* Mobile drag handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-zinc-700" />
        </div>

        {/* Header Minimalis */}
        <div className="flex items-start justify-between px-5 pt-4 pb-3">
          <div>
            <h3 className="font-semibold text-[#0F172A] dark:text-zinc-100 text-lg leading-tight">
              Scan barcode
            </h3>
            <p className="text-xs text-[#64748B] dark:text-zinc-400 mt-0.5">
              Arahkan kamera ke barcode kemasan
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup scanner"
            className="w-9 h-9 -mr-1.5 rounded-lg inline-flex items-center justify-center text-[#64748B] hover:text-[#0F172A] dark:hover:text-zinc-200 hover:bg-[#F8FAFC] dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scanner */}
        <div className="px-5 pb-5 space-y-3">
          <BarcodeScanner
            autoStart
            continuous
            cooldownMs={1500}
            onScan={(code) => {
              setLastScanned(code);
              onScanSuccess(code);
            }}
          />

          {lastScanned && (
            <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 rounded-xl flex items-center justify-between text-xs">
              <span className="text-[#047857] dark:text-emerald-300 font-medium flex items-center gap-1.5">
                <Volume2 className="w-4 h-4" />
                Terdeteksi: <strong className="font-mono">{lastScanned}</strong>
              </span>
              <span className="text-[11px] text-[#047857] font-semibold uppercase tracking-wider">
                Berhasil
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
