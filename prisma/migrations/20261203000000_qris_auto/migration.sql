-- ===== QRIS otomatis (deteksi pembayaran dari notifikasi HP merchant) =====

-- CreateEnum
CREATE TYPE "QrisIntentStatus" AS ENUM ('PENDING', 'PAID', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "NotifStatus" AS ENUM ('MATCHED', 'UNMATCHED', 'LATE', 'UNPARSED');

-- CreateTable
CREATE TABLE "perangkat_notif" (
    "id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "secret_enc" TEXT NOT NULL,
    "paket_diizinkan" TEXT[],
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "terakhir_aktif" TIMESTAMP(3),
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "perangkat_notif_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "webhook_nonce" (
    "perangkat_id" TEXT NOT NULL,
    "nonce" TEXT NOT NULL,
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webhook_nonce_pkey" PRIMARY KEY ("perangkat_id","nonce")
);

-- CreateTable
CREATE TABLE "notif_pembayaran" (
    "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
    "perangkat_id" TEXT NOT NULL,
    "event_hash" TEXT NOT NULL,
    "paket" TEXT NOT NULL,
    "jumlah" INTEGER,
    "teks" TEXT NOT NULL,
    "status" "NotifStatus" NOT NULL,
    "waktu_notif" TIMESTAMP(3) NOT NULL,
    "diterima_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ditinjau_pada" TIMESTAMP(3),

    CONSTRAINT "notif_pembayaran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "qris_intent" (
    "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
    "kasir_id" TEXT NOT NULL,
    "base_total" INTEGER NOT NULL,
    "offset" INTEGER NOT NULL DEFAULT 0,
    "amount" INTEGER NOT NULL,
    "status" "QrisIntentStatus" NOT NULL DEFAULT 'PENDING',
    "expires_at" TIMESTAMP(3) NOT NULL,
    "paid_at" TIMESTAMP(3),
    "event_id" TEXT,
    "transaksi_id" TEXT,
    "ditinjau_pada" TIMESTAMP(3),
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "qris_intent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "webhook_audit" (
    "id" TEXT NOT NULL DEFAULT gen_random_uuid(),
    "perangkat_id" TEXT,
    "ip" TEXT,
    "hasil" TEXT NOT NULL,
    "alasan" TEXT NOT NULL,
    "dibuat_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webhook_audit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "notif_pembayaran_event_hash_key" ON "notif_pembayaran"("event_hash");

-- CreateIndex
CREATE INDEX "notif_pembayaran_status_diterima_pada_idx" ON "notif_pembayaran"("status", "diterima_pada");

-- CreateIndex
CREATE UNIQUE INDEX "qris_intent_event_id_key" ON "qris_intent"("event_id");

-- CreateIndex
CREATE UNIQUE INDEX "qris_intent_transaksi_id_key" ON "qris_intent"("transaksi_id");

-- CreateIndex
CREATE INDEX "qris_intent_status_expires_at_idx" ON "qris_intent"("status", "expires_at");

-- CreateIndex
CREATE INDEX "qris_intent_kasir_id_status_idx" ON "qris_intent"("kasir_id", "status");

-- CreateIndex
CREATE INDEX "webhook_nonce_dibuat_pada_idx" ON "webhook_nonce"("dibuat_pada");

-- CreateIndex
CREATE INDEX "webhook_audit_hasil_dibuat_pada_idx" ON "webhook_audit"("hasil", "dibuat_pada");

-- CreateIndex
CREATE INDEX "webhook_audit_ip_dibuat_pada_idx" ON "webhook_audit"("ip", "dibuat_pada");

-- AddForeignKey
ALTER TABLE "webhook_nonce" ADD CONSTRAINT "webhook_nonce_perangkat_id_fkey" FOREIGN KEY ("perangkat_id") REFERENCES "perangkat_notif"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notif_pembayaran" ADD CONSTRAINT "notif_pembayaran_perangkat_id_fkey" FOREIGN KEY ("perangkat_id") REFERENCES "perangkat_notif"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qris_intent" ADD CONSTRAINT "qris_intent_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "notif_pembayaran"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qris_intent" ADD CONSTRAINT "qris_intent_transaksi_id_fkey" FOREIGN KEY ("transaksi_id") REFERENCES "transaksi"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- WAJIB: Prisma tidak bisa mendeklarasikan partial unique index, jadi ditambahkan manual.
-- Menjamin tidak pernah ada dua intent PENDING dengan nominal yang sama.
CREATE UNIQUE INDEX "qris_intent_amount_pending_uniq"
  ON "qris_intent" ("amount")
  WHERE "status" = 'PENDING';
