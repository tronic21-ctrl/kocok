// Detail grup dari tautan undangan #/grup/<id>. Bisa dilihat tanpa dompet (baca saja); dompet baru diminta
// saat menekan tombol. Satu tombol utama menurut keadaan grup dan orang ini.
import { useState } from "react";
import { bukaAmplop, gabung, keluar, kocok, setor, tarikHadiah, tarikSisa } from "../chain/aksi.ts";
import { daftarAksi, faseGrup, type Aksi } from "../logika/aturan.ts";
import { durasi, persen, qusdc, witPanjang } from "../logika/format.ts";
import { ringkasanBuka, statusAnggota, urutkanAnggota } from "../logika/tampilan.ts";
import type { Anggota, Grup } from "../logika/tipe.ts";
import { Bilah, BarisAnggota, BlokAksi, PeringatanAmplop, PilihDompet, StatusTransaksi } from "./komponen.tsx";
import { useApp, usePenjalan } from "./konteks.tsx";
import { useGrup, useWaktuChain } from "./data.ts";

function Hitung({ grup, sekarang }: { grup: Grup; sekarang: bigint }) {
  const fase = faseGrup(grup, sekarang);
  if (fase === "menunggu-anggota") {
    return (
      <>
        <p className="sisa">Menunggu anggota</p>
        <p className="batas">{grup.members.length} dari {grup.size} orang sudah gabung. Arisan mulai begitu grup penuh.</p>
      </>
    );
  }
  if (fase === "selesai") {
    return (
      <>
        <p className="sisa">Arisan selesai</p>
        <p className="batas">Semua anggota sudah dapat giliran. Tarik sisa uangmu kapan saja.</p>
      </>
    );
  }
  if (fase === "siap-dikocok") {
    return (
      <>
        <p className="sisa">Waktunya kocok</p>
        <p className="batas">Waktu buka amplop habis {witPanjang(grup.revealDeadline)}.</p>
      </>
    );
  }
  const batas = fase === "setor" ? grup.contributeDeadline : grup.revealDeadline;
  return (
    <>
      <p className="sisa">Tinggal {durasi(batas - sekarang)}</p>
      <p className="batas">
        {fase === "setor" ? "untuk setor" : "untuk buka amplop"}, sampai {witPanjang(batas)}
      </p>
    </>
  );
}

function Uangku({ m }: { m: Anggota }) {
  const baris: [string, bigint][] = [
    ["Jaminan", m.collateral],
    ["Uang ditahan", m.withheld],
    ["Bisa ditarik", m.claimable],
  ];
  if (m.debt > 0n) baris.push(["Utang ke anggota lain", m.debt]);
  if (m.credit > 0n) baris.push(["Piutang dari anggota lain", m.credit]);
  return (
    <section>
      <h2>Uangku di grup ini</h2>
      <ul className="daftar">
        {baris.map(([label, nilai]) => (
          <li key={label}>
            <span className="nama">{label}</span>
            <span className="kanan nilai">{qusdc(nilai)}</span>
          </li>
        ))}
      </ul>
      {m.deferredRound !== 0 && (
        <p className="catatan">
          <b>! Kamu sedang antre sejak putaran {m.deferredRound}.</b> Kamu tetap dapat giliran paling akhir. Setoran yang terlewat dipotong dari hadiahmu.
        </p>
      )}
    </section>
  );
}

export function DetailGrup({ id }: { id: bigint }) {
  const { j, dompet, sambungDompet } = useApp();
  const { grup, anggota, galat, tidakAda, muat } = useGrup(id);
  const sekarang = useWaktuChain();
  const penjalan = usePenjalan();
  const [disalin, setDisalin] = useState(false);

  if (tidakAda) {
    return (
      <>
        <Bilah judul={`Grup ${id}`} kembali />
        <main className="isi"><p>! Grup nomor {id.toString()} tidak ada. Periksa lagi nomornya.</p></main>
      </>
    );
  }
  if (!grup || sekarang === undefined) {
    return (
      <>
        <Bilah judul={`Grup ${id}`} kembali />
        <main className="isi"><p>{galat ? `! ${galat}` : "Memuat data grup dari jaringan..."}</p></main>
      </>
    );
  }

  const akun = dompet?.akun;
  const saya = akun ? anggota.find((m) => m.address.toLowerCase() === akun.toLowerCase()) : undefined;
  const fase = faseGrup(grup, sekarang);
  const aksi = daftarAksi(grup, saya, sekarang);
  const utama = aksi.find((a) => a.utama) ?? aksi[0];
  const lain = aksi.filter((a) => a !== utama);

  const jalankan = (a: Aksi, izinkanTidakStabil = false) =>
    void penjalan
      .jalankan(async (ctx) => {
        const g = grup;
        if (a.jenis === "gabung") await gabung(ctx, g);
        else if (a.jenis === "keluar") await keluar(ctx, g);
        else if (a.jenis === "setor") await setor(ctx, g, { izinkanTidakStabil });
        else if (a.jenis === "buka") await bukaAmplop(ctx, g);
        else if (a.jenis === "kocok") await kocok(ctx, g);
        else if (a.jenis === "tarik-hadiah") await tarikHadiah(ctx, g);
        else if (a.jenis === "tarik-sisa") await tarikSisa(ctx, g);
      })
      .then(() => muat());

  const baris = <StatusTransaksi penjalan={penjalan} onLanjutTidakStabil={() => utama && jalankan(utama, true)} />;
  const tautanUndangan = `${location.origin}${location.pathname}#/grup/${id}`;
  const salin = () => void navigator.clipboard?.writeText(tautanUndangan).then(() => setDisalin(true));
  const buka = fase === "buka" ? ringkasanBuka(grup, anggota) : undefined;
  const sub =
    fase === "menunggu-anggota" ? `Grup ${id}, belum mulai` : fase === "selesai" ? `Grup ${id}, selesai` : `Grup ${id}, putaran ${grup.round} dari ${grup.size}`;

  return (
    <>
      <Bilah judul={`Arisan grup ${id}`} sub={sub} kembali />
      <main className="isi">
        <section>
          <Hitung grup={grup} sekarang={sekarang} />
          {utama ? (
            <BlokAksi aksi={utama} penjalan={penjalan} onTekan={() => jalankan(utama)} status={baris} />
          ) : !akun ? (
            <>
              <p className="petunjuk">Kalau kamu anggota grup ini, sambungkan dompet untuk setor dan buka amplop.</p>
              <button className="utama" onClick={() => void sambungDompet()}>Sambung dompet</button>
            </>
          ) : (
            <p className="petunjuk">{saya ? "Tidak ada yang perlu kamu lakukan sekarang." : "Dompet ini bukan anggota grup ini."}</p>
          )}
          {(utama?.jenis === "buka" || utama?.jenis === "setor") && <PeringatanAmplop />}
          <PilihDompet />
          {/* status tetap tampil walau tombolnya hilang setelah aksi berhasil */}
          {!utama && baris}
          {lain.map((a) => (
            <p key={a.jenis}>
              <button className="tautan" disabled={penjalan.sibuk} onClick={() => jalankan(a)}>{a.label}</button>
              <br />
              <span className="kecil">{a.akibat}</span>
            </p>
          ))}
        </section>

        {saya && <Uangku m={saya} />}

        <section>
          <h2>{buka ? buka.judul : `Anggota (${grup.members.length} dari ${grup.size})`}</h2>
          {buka && buka.total < anggota.length && <p className="sub">Yang sudah dapat giliran, sedang antre, atau tidak setor tidak ikut undian putaran ini.</p>}
          <ul className="daftar">
            {urutkanAnggota(anggota, akun).map((m) => (
              <BarisAnggota key={m.address} alamat={m.address} kamu={m.address.toLowerCase() === akun?.toLowerCase()} status={statusAnggota(grup, m, fase)} />
            ))}
          </ul>
        </section>

        <section>
          <h2>Aturan grup ini</h2>
          <ul className="daftar">
            <li><span className="nama">Setoran per putaran</span><span className="kanan nilai">{qusdc(grup.contribution)}</span></li>
            <li><span className="nama">Jaminan minimal</span><span className="kanan nilai">{qusdc(grup.minCollateral)}</span></li>
            <li><span className="nama">Fase setor</span><span className="kanan">{grup.period ? durasi(grup.period) : "-"}</span></li>
            <li><span className="nama">Fase buka amplop</span><span className="kanan">{grup.revealWindow ? durasi(grup.revealWindow) : "-"}</span></li>
            <li><span className="nama">Upah kocok</span><span className="kanan">{persen(grup.feeBps)}</span></li>
            <li>
              <span className="nama">Jaminan untuk pemenang</span>
              <span className="kanan">{grup.coverageBps === 10_000 ? "Penuh (100%)" : `! ${persen(grup.coverageBps)}`}</span>
            </li>
          </ul>
          <p className="catatan">
            Kontrak resmi: <span style={{ fontFamily: "ui-monospace, monospace" }}>{j.kocok}</span>
          </p>
        </section>

        <section>
          <h2>Ajak anggota</h2>
          <p className="sub">Kirim tautan ini lewat WhatsApp. Anggota bisa melihat grup tanpa menyambung dompet.</p>
          <button className="kedua" onClick={salin}>{disalin ? "Tautan disalin" : "Salin tautan undangan"}</button>
          <p>
            <a href={`https://wa.me/?text=${encodeURIComponent(`Ayo ikut arisan Kocok grup ${id}: ${tautanUndangan}`)}`} target="_blank" rel="noreferrer">
              Kirim lewat WhatsApp
            </a>
          </p>
        </section>
      </main>
    </>
  );
}
