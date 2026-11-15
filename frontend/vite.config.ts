import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { pilihJaringan } from "./src/config.ts";

// Hasil build berupa file statis dengan routing hash, jadi base relatif supaya jalan di host mana pun.
// Jaringan diperiksa saat build juga, supaya build mainnet gagal dengan pesan jelas selama alamat Kocok mainnet
// belum diisi, bukan menghasilkan situs yang kosong.
export default defineConfig(({ mode }) => {
  pilihJaringan({ ...loadEnv(mode, process.cwd(), "VITE_"), ...process.env });
  return {
    base: "./",
    plugins: [react()],
    server: { host: "127.0.0.1", port: 5173 },
  };
});
