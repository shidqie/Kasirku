/**
 * Kelola perangkat (HP merchant). Secret hanya ditampilkan SEKALI saat dibuat/diputar.
 *
 *   npx tsx --env-file=.env scripts/qris-device.ts create "HP Kasir 1" "com.paket.merchant1,com.paket.merchant2"
 *   npx tsx --env-file=.env scripts/qris-device.ts rotate <deviceId>
 *   npx tsx --env-file=.env scripts/qris-device.ts disable <deviceId>
 *   npx tsx --env-file=.env scripts/qris-device.ts list
 */
import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { encryptSecret } from "../src/lib/qris-auto/crypto";

const prisma = new PrismaClient();
const [cmd, ...args] = process.argv.slice(2);

const newSecret = () => randomBytes(32).toString("base64url");

async function main() {
  switch (cmd) {
    case "create": {
      const [nama, paketCsv] = args;
      const paket = (paketCsv ?? "").split(",").map((s) => s.trim()).filter(Boolean);
      if (!nama || paket.length === 0) throw new Error('Pakai: create "<nama>" "<paket1,paket2>"');
      const id = randomBytes(12).toString("base64url");
      const secret = newSecret();
      await prisma.perangkatNotif.create({
        data: { id, nama, secretEnc: encryptSecret(secret), paketDiizinkan: paket },
      });
      console.log("Device ID :", id);
      console.log("Secret    :", secret, "(simpan sekarang, tidak akan ditampilkan lagi)");
      console.log("Paket     :", paket.join(", "));
      break;
    }
    case "rotate": {
      const [id] = args;
      if (!id) throw new Error("Pakai: rotate <deviceId>");
      const secret = newSecret();
      await prisma.perangkatNotif.update({
        where: { id },
        data: { secretEnc: encryptSecret(secret), aktif: true },
      });
      console.log("Secret baru:", secret, "(perbarui juga di aplikasi HP)");
      break;
    }
    case "disable": {
      const [id] = args;
      if (!id) throw new Error("Pakai: disable <deviceId>");
      await prisma.perangkatNotif.update({ where: { id }, data: { aktif: false } });
      console.log("Perangkat dinonaktifkan:", id);
      break;
    }
    case "list": {
      const list = await prisma.perangkatNotif.findMany({
        orderBy: { dibuatPada: "desc" },
        select: { id: true, nama: true, aktif: true, terakhirAktif: true, paketDiizinkan: true },
      });
      console.table(list);
      break;
    }
    default:
      console.log('Perintah: create "<nama>" "<paket1,paket2>" | rotate <id> | disable <id> | list');
  }
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
