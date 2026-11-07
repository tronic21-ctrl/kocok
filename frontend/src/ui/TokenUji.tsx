// Token uji (MockQUSDC) untuk testnet dan anvil saja. Diberi label jelas bahwa token ini tidak bernilai.
import { useEffect, useState } from "react";
import { formatEther, parseUnits } from "viem";
import { ambilTokenUji } from "../chain/aksi.ts";
import { bacaToken } from "../chain/baca.ts";
import { qusdc } from "../logika/format.ts";
import { Bilah, PilihDompet, StatusTransaksi } from "./komponen.tsx";
import { useApp, usePenjalan } from "./konteks.tsx";

const JUMLAH = parseUnits("1000", 6);

export function TokenUji() {
  const { pub, j, dompet } = useApp();
  const penjalan = usePenjalan();
  const [saldo, setSaldo] = useState<{ qusdc: bigint; qie: bigint } | undefined>();
  const [muatUlang, setMuatUlang] = useState(0);

  useEffect(() => {
    if (!dompet) return;
    void Promise.all([bacaToken(pub, j, dompet.akun), pub.getBalance({ address: dompet.akun })])
      .then(([t, qie]) => setSaldo({ qusdc: t.saldo, qie }))
      .catch(() => undefined);
  }, [pub, j, dompet, muatUlang]);

  if (!j.tokenUji) {
    return (
      <>
        <Bilah judul="Token uji" kembali />
        <main className="isi"><p>! Token uji hanya ada di testnet.</p></main>
      </>
    );
  }

  return (
    <>
      <Bilah judul="Token uji" sub={`${j.label}, tidak bernilai`} kembali />
      <main className="isi">
        <section>
          <p className="sisa">Token uji, tidak bernilai</p>
          <p className="batas">MockQUSDC hanya untuk mencoba Kocok di testnet. Tidak bisa dijual atau ditukar dengan uang.</p>
          <p className="petunjuk">Tekan sekali, lalu setujui di dompet.</p>
          <button className="utama" disabled={penjalan.sibuk} onClick={() => void penjalan.jalankan((ctx) => ambilTokenUji(ctx, JUMLAH)).then(() => setMuatUlang((n) => n + 1))}>
            {penjalan.sibuk ? "Menunggu..." : `Ambil ${qusdc(JUMLAH).replace("QUSDC", "MockQUSDC")}`}
          </button>
          <p className="akibat">Biaya transaksi dibayar dengan QIE testnet dari faucet.</p>
          <PilihDompet />
          <StatusTransaksi penjalan={penjalan} />
        </section>
        {dompet && saldo && (
          <section>
            <h2>Saldo dompetmu</h2>
            <ul className="daftar">
              <li><span className="nama">MockQUSDC (token uji)</span><span className="kanan nilai">{qusdc(saldo.qusdc).replace("QUSDC", "MockQUSDC")}</span></li>
              <li>
                <span className="nama">QIE untuk biaya</span>
                <span className={`kanan ${saldo.qie === 0n ? "status-perhatian" : "nilai"}`}>{saldo.qie === 0n ? "! 0 QIE" : `${Number(formatEther(saldo.qie)).toFixed(4)} QIE`}</span>
              </li>
            </ul>
          </section>
        )}
        {j.faucet && (
          <section>
            <h2>Butuh QIE untuk biaya?</h2>
            <p className="sub">Ambil QIE testnet gratis di <a href={j.faucet} target="_blank" rel="noreferrer">faucet QIE</a>.</p>
          </section>
        )}
      </main>
    </>
  );
}
