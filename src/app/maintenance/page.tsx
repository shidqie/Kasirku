import type { Metadata } from "next";
import Image from "next/image";
import { Check, CloudUpload, Github, RefreshCw, ShieldCheck, Wrench } from "lucide-react";

export const metadata: Metadata = {
  title: "Mohon Maaf, Sedang Ada Perbaikan - Kasirku POS",
  description:
    "Kasirku POS sedang dalam proses perbaikan dan unggah pembaruan ke GitHub. Layanan akan segera kembali normal.",
  robots: { index: false, follow: false },
};

const steps = [
  { label: "Pembaruan sistem", state: "done" as const },
  { label: "Upload ke GitHub", state: "active" as const },
  { label: "Verifikasi layanan", state: "waiting" as const },
];

export default function MaintenancePage() {
  return (
    <main className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden bg-[var(--canvas)] px-4 py-10 text-[var(--text)]">
      {/* Latar dekoratif */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-24 -top-32 h-80 w-80 rounded-full bg-[var(--primary-light)] opacity-70 blur-3xl" />
        <div className="absolute -bottom-40 -right-24 h-96 w-96 rounded-full bg-[var(--primary-light)] opacity-50 blur-3xl" />
        <div className="absolute left-1/2 top-1/2 h-[38rem] w-[38rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/40 blur-3xl dark:bg-white/[0.02]" />
      </div>

      <section className="relative w-full max-w-2xl rounded-[28px] border border-[var(--border)] bg-[var(--card)] p-6 shadow-[var(--sh-raised)] sm:p-10">
        {/* Brand */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-[14px] border border-[var(--border)] bg-[var(--inset)]">
              <Image
                src="/logo-192.png"
                alt="Logo Toko Gagan"
                width={44}
                height={44}
                priority
                className="h-full w-full object-cover"
              />
            </span>
            <div>
              <p className="text-body-lg font-bold leading-tight">Kasirku POS</p>
              <p className="text-caption text-[var(--text2)]">Toko Gagan 2</p>
            </div>
          </div>

          <span
            role="status"
            className="inline-flex items-center gap-2 rounded-full border border-[var(--primary-border)] bg-[var(--primary-light)] px-3 py-1.5 text-micro font-bold uppercase tracking-wide text-[var(--primary)]"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--primary)] opacity-60 motion-reduce:animate-none" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--primary)]" />
            </span>
            Maintenance
          </span>
        </div>

        <div className="mt-8 text-center sm:text-left">
          <div className="relative mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-[20px] bg-[var(--primary-light)] text-[var(--primary)] sm:mx-0">
            <Wrench className="h-7 w-7" aria-hidden />
            <span className="absolute -bottom-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full border-4 border-[var(--card)] bg-[var(--text)] text-[var(--card)]">
              <Github className="h-4 w-4" aria-hidden />
            </span>
          </div>

          <h1 className="text-heading font-bold tracking-tight sm:text-display">
            Mohon maaf, sedang ada perbaikan
          </h1>
          <p className="mt-3 text-body leading-relaxed text-[var(--text2)]">
            Kami sedang memperbarui sistem dan mengunggah perubahan terbaru ke GitHub.
            Kasirku POS akan segera kembali normal. Terima kasih atas kesabaran Anda.
          </p>
        </div>

        {/* Progres proses */}
        <div className="mt-7 rounded-2xl border border-[var(--border)] bg-[var(--inset)] p-4">
          <div className="flex items-center gap-2 text-caption font-semibold uppercase tracking-wide text-[var(--text2)]">
            <CloudUpload className="h-4 w-4" aria-hidden />
            Proses pembaruan
          </div>
          <ol className="mt-4 space-y-3">
            {steps.map((step) => (
              <li key={step.label} className="flex items-center gap-3">
                <span
                  className={[
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold",
                    step.state === "done"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-400"
                      : step.state === "active"
                        ? "border-[var(--primary-border)] bg-[var(--primary-light)] text-[var(--primary)]"
                        : "border-[var(--border)] bg-[var(--card)] text-[var(--text3)]",
                  ].join(" ")}
                >
                  {step.state === "done" ? (
                    <Check className="h-3.5 w-3.5" aria-hidden />
                  ) : step.state === "active" ? (
                    <RefreshCw className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  )}
                </span>
                <span
                  className={[
                    "text-body",
                    step.state === "waiting" ? "text-[var(--text3)]" : "font-semibold text-[var(--text)]",
                  ].join(" ")}
                >
                  {step.label}
                  {step.state === "active" && (
                    <span className="ml-2 text-caption font-normal text-[var(--text2)]">
                      sedang berjalan…
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ol>
        </div>

        {/* Aksi */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <a href="/maintenance" className="btn btn-primary flex-1">
            <RefreshCw className="h-4 w-4" aria-hidden />
            Muat Ulang Halaman
          </a>
          <a href="/login" className="btn btn-secondary flex-1">
            Coba Masuk Kembali
          </a>
        </div>

        <p className="mt-5 flex items-center justify-center gap-2 text-caption text-[var(--text3)]">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden />
          Data transaksi tetap aman. Jika halaman ini masih muncul, silakan hubungi admin toko.
        </p>
      </section>
    </main>
  );
}
