"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, Check } from "lucide-react";
import { Modal, Button, CurrencyInput, Badge, useToast } from "@/components/ui";
import { formatRupiah, formatDayDate } from "@/lib/formatters";

export interface KasbonDebtItem {
  id: string;
  transaksiId?: string | null;
  jumlah: number;
  dibuatPada: string;
  catatan?: string | null;
}

export interface KasbonPaymentItem {
  id: string;
  jumlah: number;
  dibuatPada: string;
}

export interface DebtGroup {
  key: string;
  label: string;
  date: string;
  total: number;
  terbayar: number;
  sisa: number;
  status: "Belum" | "Sebagian" | "Lunas";
}

export function computeFifoDebtGroups(
  debts: KasbonDebtItem[],
  payments: KasbonPaymentItem[],
  memberSaldoKasbon: number
): { groups: DebtGroup[]; totalSisa: number; discrepancy: number } {
  const map = new Map<string, { label: string; date: string; total: number }>();

  for (const d of debts) {
    const key = d.transaksiId ? `trx:${d.transaksiId}` : `date:${d.dibuatPada.slice(0, 10)}`;
    const existing = map.get(key);
    const label = d.transaksiId
      ? `Nota #${d.transaksiId.slice(-6).toUpperCase()}`
      : `Hutang ${formatDayDate(d.dibuatPada)}`;
    if (existing) {
      existing.total += Number(d.jumlah) || 0;
    } else {
      map.set(key, { label, date: d.dibuatPada, total: Number(d.jumlah) || 0 });
    }
  }

  const sorted = Array.from(map.entries())
    .map(([key, v]) => ({ key, ...v }))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  let remainingPaymentPool = payments.reduce((sum, p) => sum + (Number(p.jumlah) || 0), 0);
  const groups: DebtGroup[] = sorted.map((g) => {
    const terbayar = Math.min(g.total, Math.max(0, remainingPaymentPool));
    remainingPaymentPool = Math.max(0, remainingPaymentPool - terbayar);
    const sisa = Math.max(0, g.total - terbayar);
    const status: DebtGroup["status"] =
      sisa === 0 ? "Lunas" : terbayar > 0 ? "Sebagian" : "Belum";
    return { ...g, terbayar, sisa, status };
  });

  const totalSisa = groups.reduce((sum, g) => sum + g.sisa, 0);
  const discrepancy = totalSisa - (Number(memberSaldoKasbon) || 0);
  return { groups, totalSisa, discrepancy };
}

export interface BayarKasbonModalProps {
  open: boolean;
  onClose: () => void;
  memberId: string;
  memberName: string;
  saldoKasbon: number;
  debts: KasbonDebtItem[];
  payments: KasbonPaymentItem[];
  onSuccess: () => void;
}

export function BayarKasbonModal({
  open,
  onClose,
  memberId,
  memberName,
  saldoKasbon,
  debts,
  payments,
  onSuccess,
}: BayarKasbonModalProps) {
  const toast = useToast();
  const [payMode, setPayMode] = useState<"bebas" | "nota">("bebas");
  const [selectedKey, setSelectedKey] = useState<string>("");
  const [nominal, setNominal] = useState<number>(0);
  const [metode, setMetode] = useState<"TUNAI" | "QRIS" | "TRANSFER">("TUNAI");
  const [uangDiterima, setUangDiterima] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);

  const { groups, totalSisa, discrepancy } = useMemo(
    () => computeFifoDebtGroups(debts, payments, saldoKasbon),
    [debts, payments, saldoKasbon]
  );

  const unpaidGroups = useMemo(() => groups.filter((g) => g.sisa > 0), [groups]);
  const selectedGroup = unpaidGroups.find((g) => g.key === selectedKey) || unpaidGroups[0] || null;
  const maxAllowed = payMode === "nota" && selectedGroup ? selectedGroup.sisa : totalSisa;

  // Pratinjau alokasi FIFO untuk nominal yang akan dibayar
  const fifoPreview = useMemo(() => {
    let pool = Math.min(nominal, maxAllowed);
    return unpaidGroups
      .map((g) => {
        const allocated = Math.min(g.sisa, Math.max(0, pool));
        pool = Math.max(0, pool - allocated);
        return { key: g.key, label: g.label, allocated, sisaSetelah: g.sisa - allocated };
      })
      .filter((x) => x.allocated > 0);
  }, [nominal, maxAllowed, unpaidGroups]);

  const kembalian = metode === "TUNAI" && uangDiterima > nominal ? uangDiterima - nominal : 0;

  const handleConfirm = async () => {
    if (submitting) return;
    if (nominal <= 0) {
      toast.error("Nominal pembayaran harus lebih dari Rp 0.", undefined, "kasbon-pay");
      return;
    }
    if (nominal > maxAllowed) {
      toast.error(
        `Nominal tidak boleh melebihi sisa (${formatRupiah(maxAllowed)}).`,
        undefined,
        "kasbon-pay"
      );
      return;
    }
    if (metode === "TUNAI" && uangDiterima > 0 && uangDiterima < nominal) {
      toast.error("Uang diterima kurang dari nominal pembayaran.", undefined, "kasbon-pay");
      return;
    }

    setSubmitting(true);
    try {
      const catatan =
        payMode === "nota" && selectedGroup
          ? `Pembayaran untuk ${selectedGroup.label} (dicatat ke saldo kasbon)`
          : "Pembayaran kasbon (alokasi FIFO)";

      const res = await fetch(`/api/members/${memberId}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jumlah: nominal,
          metode,
          uangDiterima: metode === "TUNAI" ? uangDiterima || nominal : nominal,
          kembalian,
          catatan,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Gagal mencatat pembayaran");

      toast.success(
        `Pembayaran ${formatRupiah(nominal)} untuk ${memberName} berhasil dicatat.`,
        undefined,
        "kasbon-pay"
      );
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Gagal mencatat pembayaran", undefined, "kasbon-pay");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!submitting) onClose();
      }}
      title={`Bayar Kasbon — ${memberName}`}
      description={`Total sisa hutang: ${formatRupiah(totalSisa)}`}
      footer={
        <>
          <Button variant="secondary" disabled={submitting} onClick={onClose}>
            Batal
          </Button>
          <Button
            variant="primary"
            loading={submitting}
            disabled={submitting || nominal <= 0 || nominal > maxAllowed}
            leftIcon={<Check className="w-4 h-4" />}
            onClick={handleConfirm}
          >
            Konfirmasi Bayar
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {discrepancy !== 0 && (
          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-200 text-xs">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Selisih terdeteksi antara total sisa FIFO ({formatRupiah(totalSisa)}) dan saldo kasbon (
              {formatRupiah(saldoKasbon)}): {formatRupiah(Math.abs(discrepancy))}.
            </span>
          </div>
        )}

        {/* Mode Bayar */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setPayMode("bebas")}
            className={`min-h-[44px] px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
              payMode === "bebas"
                ? "border-[var(--primary)] bg-[var(--primary-light)] text-slate-900 dark:bg-zinc-800 dark:text-zinc-100"
                : "border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400"
            }`}
          >
            Nominal Bebas (FIFO)
          </button>
          <button
            type="button"
            onClick={() => {
              setPayMode("nota");
              if (unpaidGroups[0]) {
                setSelectedKey(unpaidGroups[0].key);
                setNominal(unpaidGroups[0].sisa);
              }
            }}
            className={`min-h-[44px] px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
              payMode === "nota"
                ? "border-[var(--primary)] bg-[var(--primary-light)] text-slate-900 dark:bg-zinc-800 dark:text-zinc-100"
                : "border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400"
            }`}
          >
            Pilih Nota
          </button>
        </div>

        {/* Daftar Nota jika mode "nota" */}
        {payMode === "nota" && (
          <div className="space-y-1.5 max-h-40 overflow-y-auto">
            {unpaidGroups.map((g) => {
              const active = (selectedGroup?.key || "") === g.key;
              return (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => {
                    setSelectedKey(g.key);
                    setNominal(g.sisa);
                  }}
                  className={`w-full p-2.5 rounded-lg border text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                    active
                      ? "border-[var(--primary)] bg-slate-50 dark:bg-zinc-800/80"
                      : "border-slate-200 dark:border-zinc-800"
                  }`}
                >
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-zinc-100">{g.label}</p>
                    <p className="text-slate-500 dark:text-zinc-400">
                      Sisa: {formatRupiah(g.sisa)}
                    </p>
                  </div>
                  <Badge variant={g.status === "Sebagian" ? "warning" : "danger"}>
                    {g.status}
                  </Badge>
                </button>
              );
            })}
          </div>
        )}

        <CurrencyInput
          label={`Nominal Pembayaran (Maks: ${formatRupiah(maxAllowed)})`}
          value={nominal}
          onChange={setNominal}
        />

        {/* Metode Pembayaran */}
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-700 dark:text-zinc-300">Metode</p>
          <div className="grid grid-cols-3 gap-2">
            {(["TUNAI", "QRIS", "TRANSFER"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMetode(m)}
                className={`min-h-[44px] rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  metode === m
                    ? "border-[var(--primary)] bg-[var(--primary-light)] text-slate-900 dark:bg-zinc-800 dark:text-zinc-100"
                    : "border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {metode === "TUNAI" && (
          <CurrencyInput
            label="Uang Diterima"
            value={uangDiterima}
            onChange={setUangDiterima}
            hint={kembalian > 0 ? `Kembalian: ${formatRupiah(kembalian)}` : undefined}
          />
        )}

        {/* Pratinjau Alokasi FIFO */}
        {payMode === "bebas" && fifoPreview.length > 0 && (
          <div className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/50 p-3 space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              Pratinjau Alokasi FIFO
            </p>
            {fifoPreview.map((item) => (
              <div key={item.key} className="flex justify-between text-xs">
                <span className="text-slate-700 dark:text-zinc-300">{item.label}</span>
                <span className="font-mono tabular-nums text-slate-900 dark:text-zinc-100">
                  {formatRupiah(item.allocated)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
