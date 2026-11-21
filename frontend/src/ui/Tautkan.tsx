// Menandatangani pesan penautan dari @kocok_arisan_bot. Pesan disusun ulang ke bentuk baku, alamatnya harus
// sama dengan dompet yang tersambung, lalu ditandatangani dengan personal_sign seperti yang diperiksa bot.
import { useState } from "react";
import { kamus } from "../bahasa/index.ts";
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
  const t = kamus().ui.tautkan;
  const ui = kamus().ui;
  const bot = <a href="https://t.me/kocok_arisan_bot" target="_blank" rel="noreferrer">@kocok_arisan_bot</a>;

  const tandaTangani = () =>
    void penjalan.jalankan(async (ctx) => {
      setPerintah(await tandaTanganTautan(ctx, tempelan, Math.floor(Date.now() / 1000)));
    });

  return (
    <>
      <Bilah judul={t.judul} sub="@kocok_arisan_bot" kembali />
      <main className="isi">
        {!perintah ? (
          <>
            <section>
              <h2>{t.caranya}</h2>
              {/* bot Telegram tetap berbahasa Indonesia (keputusan 4); kosong di kamus Indonesia */}
              {t.bahasaBot && <p className="sub">{t.bahasaBot}</p>}
              <ul className="daftar">
                {/* langkah 1 menyebut tombol yang memang tampil: Sambung dompet dulu kalau dompet belum tersambung */}
                <li>
                  <span className="nama">
                    {t.langkah1(!!dompet)}
                  </span>
                </li>
                <li><span className="nama">{t.langkah2}</span></li>
                <li><span className="nama">{t.langkah3}</span></li>
              </ul>
            </section>
            <section>
              {dompet ? (
                <button className="kedua" onClick={() => window.open(tautanBukaBot(dompet.akun), "_blank", "noreferrer")}>{t.bukaBot}</button>
              ) : (
                <>
                  <p className="petunjuk">{t.sambungDulu}</p>
                  <button className="kedua" onClick={() => void sambungDompet()}>{ui.sambungDompet}</button>
                </>
              )}
              <p className="kecil">
                {t.atauKirim}<b style={{ display: "inline" }}>{t.perintah}</b>{t.ke}
                {bot}.
              </p>
            </section>
            <section>
              <label className="isian">
                <span>{t.pesanBot}</span>
                <textarea value={tempelan} onChange={(e) => setTempelan(e.target.value)} placeholder="Kocok: tautkan alamat ke chat Telegram ..." />
                {tempelan.trim() && !terbaca && <small className="status-perhatian">{t.belumLengkap}</small>}
                {terbaca && <small>{t.berlaku(witPanjang(BigInt(terbaca.berlakuSampai)))}</small>}
              </label>
              <p className="petunjuk">{ui.tekanSekali}</p>
              <button className="utama" disabled={!terbaca || penjalan.sibuk} onClick={tandaTangani}>
                {penjalan.sibuk ? ui.menunggu : t.tandaTangani}
              </button>
              <p className="akibat">{t.sesudahTertaut}</p>
              {/* pesan tautan ikut ditandatangani dan diperiksa bot kata per kata, jadi tetap Indonesia */}
              {ui.komponen.pesanDompetIndonesia && <p className="catatan">{ui.komponen.pesanDompetIndonesia}</p>}
              <StatusTransaksi penjalan={penjalan} />
              <PilihDompet />
            </section>
          </>
        ) : (
          <section>
            <p className="sisa">{t.hampir}</p>
            <p className="batas">{t.kirimTeks}</p>
            <textarea readOnly value={perintah} />
            <button className="utama" onClick={() => void navigator.clipboard?.writeText(perintah).then(() => setDisalin(true))}>
              {disalin ? t.sudahDisalin : t.salinTeks}
            </button>
            <p className="akibat">
              {t.laluBuka}{bot}{t.danTempel}
            </p>
          </section>
        )}
      </main>
    </>
  );
}
