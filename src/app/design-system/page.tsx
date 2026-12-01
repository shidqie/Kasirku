"use client";

import React, { useState } from "react";
import { Sun, Moon, Monitor, Plus, Search, Trash2, Package } from "lucide-react";
import {
  Button,
  Input,
  CurrencyInput,
  Select,
  Textarea,
  Switch,
  Checkbox,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Modal,
  Drawer,
  ResponsiveTable,
  Badge,
  Tabs,
  EmptyState,
  PageContainer,
  PageHeader,
  Section,
  useToast,
  Skeleton,
} from "@/components/ui";
import {
  useTheme,
  ACCENT_PRESETS,
  type AccentPreset,
  type ThemeMode,
} from "@/components/shared/ThemeProvider";

const SAMPLE_ROWS = [
  { id: "1", sku: "PRD-001", nama: "Indomie Goreng 85g", harga: "Rp 3.500", status: "Tersedia" },
  { id: "2", sku: "PRD-002", nama: "Kopi ABC Susu", harga: "Rp 2.000", status: "Menipis" },
  { id: "3", sku: "PRD-003", nama: "Gula Pasir 1kg", harga: "Rp 17.500", status: "Habis" },
];

export default function DesignSystemPage() {
  const { themeMode, setThemeMode, accentColor, setAccentColor } = useTheme();
  const toast = useToast();
  const [tab, setTab] = useState("tokens");
  const [switchOn, setSwitchOn] = useState(true);
  const [checked, setChecked] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [inputVal, setInputVal] = useState("");
  const [priceVal, setPriceVal] = useState(1250000);

  return (
    <div className="min-h-screen bg-[var(--bg,#F5F7FA)] dark:bg-[#09090B] text-slate-900 dark:text-zinc-100">
      <PageContainer>
        <PageHeader
          title="Kasirku Design System"
          description="Token desain terpusat, tipografi, tema, dan komponen UI reusable."
          actions={
            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={() => setDrawerOpen(true)}>
                Buka Drawer
              </Button>
              <Button onClick={() => setModalOpen(true)} leftIcon={<Plus className="w-4 h-4" />}>
                Buka Modal
              </Button>
            </div>
          }
        />

        {/* Theme & Accent Switcher */}
        <Card>
          <CardHeader>
            <CardTitle>Tema & Warna Aksen</CardTitle>
            <CardDescription>
              Tersimpan di localStorage. Tidak ada flash tema saat halaman dimuat.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">Mode Tampilan</p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "light", label: "Terang", icon: Sun },
                    { id: "dark", label: "Gelap", icon: Moon },
                    { id: "system", label: "Sistem", icon: Monitor },
                  ] as { id: ThemeMode; label: string; icon: typeof Sun }[]
                ).map((m) => {
                  const Icon = m.icon;
                  const active = themeMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setThemeMode(m.id)}
                      className={`min-h-[44px] px-3 rounded-lg border text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                        active
                          ? "border-[var(--primary)] bg-[var(--primary-light)] text-slate-900 dark:bg-zinc-800 dark:text-zinc-100"
                          : "border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-800"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">Warna Aksen</p>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(ACCENT_PRESETS) as AccentPreset[]).map((key) => {
                  const preset = ACCENT_PRESETS[key];
                  const active = accentColor === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setAccentColor(key)}
                      className={`min-h-[44px] px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer ${
                        active
                          ? "border-slate-900 dark:border-zinc-100 bg-slate-50 dark:bg-zinc-800"
                          : "border-slate-200 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-800"
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: preset.p }}
                      />
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { value: "tokens", label: "Tokens & Tipografi" },
            { value: "forms", label: "Form & Tombol" },
            { value: "data", label: "Tabel, Badge & State" },
          ]}
        />

        {tab === "tokens" && (
          <div className="space-y-6">
            <Section title="Warna Semantic" description="Variabel CSS untuk konsistensi terang & gelap.">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { name: "Primary", color: "var(--primary)" },
                  { name: "Success", color: "#059669" },
                  { name: "Warning", color: "#D97706" },
                  { name: "Danger", color: "#DC2626" },
                ].map((c) => (
                  <Card key={c.name} className="p-3 flex items-center gap-3">
                    <span
                      className="w-9 h-9 rounded-lg shrink-0"
                      style={{ backgroundColor: c.color }}
                    />
                    <div>
                      <p className="text-xs font-semibold">{c.name}</p>
                      <p className="text-[11px] font-mono text-slate-400">{c.color}</p>
                    </div>
                  </Card>
                ))}
              </div>
            </Section>

            <Section title="Skala Tipografi" description="Plus Jakarta Sans + monospace untuk angka.">
              <Card>
                <CardContent className="space-y-3">
                  <p className="text-3xl font-bold tracking-tight">Display — 30px Bold</p>
                  <h1 className="text-2xl font-semibold tracking-tight">H1 — 24px Semibold</h1>
                  <h2 className="text-xl font-semibold">H2 — 20px Semibold</h2>
                  <h3 className="text-base font-semibold">H3 — 16px Semibold</h3>
                  <p className="text-sm">Body — 14px Regular (teks standar antarmuka)</p>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Small / Caption — 12px Regular (label & keterangan)
                  </p>
                  <p className="text-sm font-mono tabular-nums">Mono — Rp 125.000 (angka & SKU)</p>
                </CardContent>
              </Card>
            </Section>
          </div>
        )}

        {tab === "forms" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Tombol (Target Sentuh ≥ 44px)</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary">Primary</Button>
                  <Button variant="secondary">Secondary</Button>
                  <Button variant="ghost">Ghost</Button>
                  <Button variant="danger" leftIcon={<Trash2 className="w-4 h-4" />}>
                    Danger
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button loading>Loading...</Button>
                  <Button
                    variant="secondary"
                    onClick={() => toast.success("Contoh notifikasi toast berhasil!")}
                  >
                    Tampilkan Toast
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Input, Select, Textarea & Kontrol</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Input
                  label="Cari Produk"
                  placeholder="Ketik nama atau barcode..."
                  leftIcon={<Search className="w-4 h-4" />}
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                />
                <CurrencyInput
                  label="Nominal Rupiah"
                  value={priceVal}
                  onChange={setPriceVal}
                  hint={`Nilai numerik murni: ${priceVal}`}
                />
                <Select
                  label="Kategori"
                  options={[
                    { value: "sembako", label: "Sembako" },
                    { value: "minuman", label: "Minuman" },
                  ]}
                />
                <Textarea label="Catatan" placeholder="Catatan opsional..." />
                <Switch
                  checked={switchOn}
                  onChange={setSwitchOn}
                  label="Aktifkan Notifikasi"
                  description="Contoh switch dengan target sentuh 44px"
                />
                <Checkbox checked={checked} onChange={setChecked} label="Setujui syarat & ketentuan" />
              </CardContent>
              <CardFooter>
                <Button variant="secondary">Batal</Button>
                <Button>Simpan</Button>
              </CardFooter>
            </Card>
          </div>
        )}

        {tab === "data" && (
          <div className="space-y-6">
            <Section title="Badge">
              <div className="flex flex-wrap gap-2">
                <Badge variant="neutral">Neutral</Badge>
                <Badge variant="primary">Primary</Badge>
                <Badge variant="success">Lunas</Badge>
                <Badge variant="warning">Menipis</Badge>
                <Badge variant="danger">Habis</Badge>
              </div>
            </Section>

            <Section title="Responsive Table (Tabel di Desktop, Card List di Mobile)">
              <ResponsiveTable
                data={SAMPLE_ROWS}
                keyExtractor={(r) => r.id}
                columns={[
                  { key: "sku", header: "SKU", render: (r) => <span className="font-mono text-xs">{r.sku}</span> },
                  { key: "nama", header: "Nama Produk", render: (r) => r.nama },
                  { key: "harga", header: "Harga", align: "right", render: (r) => <span className="font-mono">{r.harga}</span> },
                  {
                    key: "status",
                    header: "Status",
                    render: (r) => (
                      <Badge
                        variant={
                          r.status === "Tersedia"
                            ? "success"
                            : r.status === "Menipis"
                            ? "warning"
                            : "danger"
                        }
                      >
                        {r.status}
                      </Badge>
                    ),
                  },
                ]}
              />
            </Section>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <EmptyState
                icon={<Package className="w-5 h-5" />}
                title="Belum ada data"
                description="Tambahkan produk pertama untuk mulai mencatat transaksi."
                action={<Button size="sm">Tambah Produk</Button>}
              />
              <Card>
                <CardHeader>
                  <CardTitle>Skeleton Loading</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-10 w-1/2" />
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Contoh Modal / Bottom Sheet"
          description="Di layar mobile otomatis tampil sebagai bottom sheet."
          footer={
            <>
              <Button variant="secondary" onClick={() => setModalOpen(false)}>
                Tutup
              </Button>
              <Button onClick={() => setModalOpen(false)}>Konfirmasi</Button>
            </>
          }
        >
          <p className="text-sm text-slate-600 dark:text-zinc-300">
            Konten modal ini responsif dan mendukung penutupan dengan tombol Escape atau klik area luar.
          </p>
        </Modal>

        <Drawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          title="Contoh Drawer"
          subtitle="Panel kanan (480px) di desktop, bottom sheet di mobile"
          footer={
            <>
              <Button variant="secondary" onClick={() => setDrawerOpen(false)}>
                Tutup
              </Button>
              <Button onClick={() => setDrawerOpen(false)}>Simpan</Button>
            </>
          }
        >
          <p className="text-sm text-slate-600 dark:text-zinc-300">
            Mendukung focus trap, tombol Escape, swipe untuk tutup di mobile, dan tombol Back HP.
          </p>
        </Drawer>
      </PageContainer>
    </div>
  );
}
