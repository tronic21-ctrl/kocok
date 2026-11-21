// Token uji (MockQUSDC) untuk testnet dan anvil saja. Diberi label jelas bahwa token ini tidak bernilai.
import { useEffect, useState } from "react";
import { parseUnits } from "viem";
import { kamus } from "../bahasa/index.ts";
import { ambilTokenUji } from "../chain/aksi.ts";
import { bacaToken } from "../chain/baca.ts";
import { qie, qusdc, simbolToken } from "../logika/format.ts";
import { Bilah, Pemberitahuan, PilihDompet, Status, StatusTransaksi, TeksAngka } from "./komponen.tsx";
import { useApp, usePenjalan } from "./konteks.tsx";

const JUMLAH = parseUnits("1000", 6);

export function TokenUji() {
  const { pub, j, dompet } = useApp();
  const penjalan = usePenjalan();
  const [saldo, setSaldo] = useState<{ qusdc: bigint; qie: bigint } | undefined>();
  const [muatUlang, setMuatUlang] = useState(0);
  const t = kamus().ui.tokenUji;

  useEffect(() => {
    if (!dompet) return;
    void Promise.all([bacaToken(pub, j, dompet.akun), pub.getBalance({ address: dompet.akun })])
      .then(([t, qie]) => setSaldo({ qusdc: t.saldo, qie }))
      .catch(() => undefined);
  }, [pub, j, dompet, muatUlang]);

  if (!j.tokenUji) {
    return (
      <>
        <Bilah judul={t.judul} kembali />
        <main className="isi"><Pemberitahuan tingkat="perhatian"><p>{t.hanyaTestnet}</p></Pemberitahuan></main>
      </>
    );
  }

  return (
    <>
      <Bilah judul={t.judul} sub={t.sub(j.label)} kembali />
      <main className="isi">
        <section>
          <p className="sisa">{t.judulBesar}</p>
          <p className="batas">{t.penjelasan}</p>
          <p className="petunjuk">{kamus().ui.tekanSekali}</p>
          <button className="utama" disabled={penjalan.sibuk} onClick={() => void penjalan.jalankan((ctx) => ambilTokenUji(ctx, JUMLAH)).then(() => setMuatUlang((n) => n + 1))}>
            {penjalan.sibuk ? kamus().ui.menunggu : <TeksAngka teks={t.ambil(qusdc(JUMLAH))} />}
          </button>
          <p className="akibat">{t.biaya}</p>
          <StatusTransaksi penjalan={penjalan} />
          <PilihDompet />
        </section>
        {dompet && saldo && (
          <section className="kartu kartu-utama">
            <h2>{t.saldo}</h2>
            <ul className="daftar">
              <li><span className="nama">{t.tokenUji(simbolToken())}</span><span className="kanan nilai">{qusdc(saldo.qusdc)}</span></li>
              <li>
                <span className="nama">{t.qieBiaya}</span>
                {saldo.qie === 0n ? <Status status={{ teks: "! 0 QIE", jenis: "perhatian" }} kelas="kanan" /> : <span className="kanan nilai">{qie(saldo.qie)}</span>}
              </li>
            </ul>
          </section>
        )}
        {j.faucet && (
          <section>
            <h2>{t.butuhQie}</h2>
            <p className="sub">{t.faucetAwal}<a href={j.faucet} target="_blank" rel="noreferrer">{t.faucet}</a>.</p>
          </section>
        )}
      </main>
    </>
  );
}
