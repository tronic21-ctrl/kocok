// Menandatangani pesan penautan dari @kocok_arisan_bot. Pesan disusun ulang ke bentuk baku, alamatnya harus
// sama dengan dompet yang tersambung, lalu ditandatangani dengan personal_sign seperti yang diperiksa bot.
import { useState } from "react";
import { bacaPesanTautan, tandaTanganTautan } from "../chain/aksi.ts";
import { witPanjang } from "../logika/format.ts";
import { tautanBukaBot } from "../logika/situs.ts";
import { Bilah, PilihDompet, StatusTransaksi } from "./komponen.tsx";
import { useApp, usePenjalan } from "./konteks.tsx";

export function Tautkan() {
  const penjalan = usePenjalan();
  const { dompet, sambungDompet } = useApp();
  const [tempelan, setTempelan] = useState("");
  const [perintah, setPerintah] = useState<string | undefined>();
  const [disalin, setDisalin] = useState(false);
  const terbaca = tempelan.trim() ? bacaPesanTautan(tempelan) : undefined;

  const tandaTangani = () =>
    void penjalan.jalankan(async (ctx) => {
      setPerintah(await tandaTanganTautan(ctx, tempelan, Math.floor(Date.now() / 1000)));
    });

  return (
    <>
      <Bilah judul="Pengingat lewat Telegram" sub="@kocok_arisan_bot" kembali />
      <main className="isi">
        {!perintah ? (
          <>
            <section>
              <h2>Caranya</h2>
              <ul className="daftar">
                {/* langkah 1 menyebut tombol yang memang tampil: Sambung dompet dulu kalau dompet belum tersambung */}
                <li>
                  <span className="nama">
                    1. {dompet ? "Tekan Buka bot" : "Tekan Sambung dompet, lalu Buka bot"}, lalu tekan Start di Telegram. Alamat dompetmu terisi sendiri.
                  </span>
                </li>
                <li><span className="nama">2. Salin seluruh pesan balasan bot, lalu tempel di bawah.</span></li>
                <li><span className="nama">3. Tekan tombol, lalu setujui di dompet. Tanda tangan ini tidak memindahkan uang.</span></li>
              </ul>
            </section>
            <section>
              {dompet ? (
                <button className="kedua" onClick={() => window.open(tautanBukaBot(dompet.akun), "_blank", "noreferrer")}>Buka bot</button>
              ) : (
                <>
                  <p className="petunjuk">Sambungkan dompet dulu supaya alamatmu terisi sendiri di bot.</p>
                  <button className="kedua" onClick={() => void sambungDompet()}>Sambung dompet</button>
                </>
              )}
              <p className="kecil">
                Atau kirim sendiri <b style={{ display: "inline" }}>/tautkan alamat-dompetmu</b> ke{" "}
                <a href="https://t.me/kocok_arisan_bot" target="_blank" rel="noreferrer">@kocok_arisan_bot</a>.
              </p>
            </section>
            <section>
              <label className="isian">
                <span>Pesan dari bot</span>
                <textarea value={tempelan} onChange={(e) => setTempelan(e.target.value)} placeholder="Kocok: tautkan alamat ke chat Telegram ..." />
                {tempelan.trim() && !terbaca && <small className="status-perhatian">! Pesan belum lengkap. Salin seluruh pesan, termasuk baris pertamanya.</small>}
                {terbaca && <small>Pesan ini berlaku sampai {witPanjang(BigInt(terbaca.berlakuSampai))}.</small>}
              </label>
              <p className="petunjuk">Tekan sekali, lalu setujui di dompet.</p>
              <button className="utama" disabled={!terbaca || penjalan.sibuk} onClick={tandaTangani}>
                {penjalan.sibuk ? "Menunggu..." : "Tanda tangani pesan"}
              </button>
              <p className="akibat">Setelah tertaut, bot mengingatkan kamu setor dan buka amplop.</p>
              <StatusTransaksi penjalan={penjalan} />
              <PilihDompet />
            </section>
          </>
        ) : (
          <section>
            <p className="sisa">Hampir selesai</p>
            <p className="batas">Kirim teks di bawah ini ke @kocok_arisan_bot.</p>
            <textarea readOnly value={perintah} />
            <button className="utama" onClick={() => void navigator.clipboard?.writeText(perintah).then(() => setDisalin(true))}>
              {disalin ? "Sudah disalin" : "Salin teks"}
            </button>
            <p className="akibat">
              Lalu buka <a href="https://t.me/kocok_arisan_bot" target="_blank" rel="noreferrer">@kocok_arisan_bot</a> dan tempel.
            </p>
          </section>
        )}
      </main>
    </>
  );
}
