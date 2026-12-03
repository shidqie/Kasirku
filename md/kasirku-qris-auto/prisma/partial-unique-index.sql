-- WAJIB. Prisma tidak bisa mendeklarasikan partial unique index, jadi tambahkan
-- manual ke file migration hasil `prisma migrate dev --create-only --name qris_auto`
-- (tempel di akhir migration.sql), lalu jalankan `prisma migrate deploy`.
--
-- Menjamin: tidak pernah ada dua intent PENDING dengan nominal yang sama.
CREATE UNIQUE INDEX "qris_intent_amount_pending_uniq"
  ON "qris_intent" ("amount")
  WHERE "status" = 'PENDING';
