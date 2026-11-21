// Pintu masuk bundel aplikasi. Dimuat lewat import() oleh cangkang (src/Cangkang.tsx), jadi viem, konfigurasi
// jaringan, dan gaya aplikasi tidak ikut terunduh saat orang hanya membuka landing.
import { aturBahasa, bahasaTersimpan } from "../bahasa/index.ts";
import { JARINGAN } from "../config.ts";
import { aturSimbolToken } from "../logika/format.ts";
import { App } from "./App.tsx";
import "./styles.css";

// di testnet dan anvil token selalu disebut MockQUSDC, termasuk di pesan langkah dan pesan galat
aturSimbolToken(JARINGAN.simbolToken);
// bahasa pilihan terakhir di perangkat ini; tanpa pilihan (atau localStorage tidak tersedia) selalu Indonesia
aturBahasa(bahasaTersimpan());

export default App;
