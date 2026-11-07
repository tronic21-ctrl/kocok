// Proses anak untuk tes SIGINT: memasang pembersih yang sama dengan keeper, lalu menjalankan "cast" yang lambat
// dengan password palsu. Tes menghentikannya dengan SIGINT saat file password masih ada.
import { installSecretCleanup, runWithPassword } from "../../src/keeper/signer.ts";

installSecretCleanup();
process.on("SIGINT", () => process.exit(130)); // dipasang setelah pembersih, jadi pembersih jalan lebih dulu
await runWithPassword(process.argv[2]!, ["wallet", "address"], "password-palsu-anak");
