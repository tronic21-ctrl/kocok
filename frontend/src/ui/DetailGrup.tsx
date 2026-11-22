// Detail grup dari tautan undangan #/grup/<id>. Bisa dilihat tanpa dompet (baca saja); dompet baru diminta
// saat menekan tombol. Satu tombol utama menurut keadaan grup dan orang ini.
import { useEffect, useRef, useState } from "react";
import { kamus } from "../bahasa/index.ts";
import { bukaAmplop, gabung, keluar, kocok, setor, tarikHadiah, tarikSisa } from "../chain/aksi.ts";
import { bacaAmplopPutaran, bacaPeristiwa, bacaPotongan, bacaToken } from "../chain/baca.ts";
import { bukuCocok, bukuPerluDibacaUlang, kalimatDenda, kalimatDendaAntre, putarBukuBesar, rincianPenarikan, type BukuBesar } from "../logika/bukubesar.ts";
import { bannerPotonganRingkas, daftarAksi, faseGrup, kartuSelamatRingkas, langkahSesudahMenang, pesanSaldoKurang, rincianPengumuman, sudahDitarik, uangkuBisaDitarik, type Aksi } from "../logika/aturan.ts";
import type { Address } from "viem";
import { durasi, persen, qusdc, qusdcLengkap, singkatAlamat, jamPanjang } from "../logika/format.ts";
import { kalimatPotongan, kalimatPotonganPendek, teksCadanganBelumBuka, teksCadanganLemah, teksUndianCadangan, type Potongan } from "../logika/kalimat.ts";
import { namaGrup, namaPanggilan, simpanNamaGrup } from "../logika/nama.ts";
import { kalimatTidakMembuka, tidakMembukaAmplop, type PeristiwaAmplop } from "../logika/tidakmembuka.ts";
import { jenisUndian, kalimatCalonTunggal, kalimatTanpaUndian, menangLewatAntrean, peringatanBelumAdaYangBuka, peringatanBelumSetor, ringkasanBuka, satuCalonDiUndian, statusDaftarSemua, undianCadangan, urutkanAnggota } from "../logika/tampilan.ts";
import { STATUS, type Anggota, type Grup, type Undian } from "../logika/tipe.ts";
import { Bilah, BarisAnggota, BlokAksi, Pemberitahuan, PeringatanAmplop, PilihDompet, StatusTransaksi, TeksAngka, useGulungSekali } from "./komponen.tsx";
import { useApp, usePenjalan } from "./konteks.tsx";
import { useGrup, useWaktuChain } from "./data.ts";

function Hitung({ grup, sekarang }: { grup: Grup; sekarang: bigint }) {
  const fase = faseGrup(grup, sekarang);
  const t = kamus().ui.detail;
  if (fase === "menunggu-anggota") {
    return (
      <>
        <p className="sisa">{t.menungguAnggota}</p>
        <p className="batas">{t.sudahGabung(grup.members.length, grup.size)}</p>
      </>
    );
  }
  if (fase === "selesai") {
    return (
      <>
        <p className="sisa">{t.selesai}</p>
        <p className="batas">{t.selesaiSub}</p>
      </>
    );
  }
  if (fase === "siap-dikocok") {
    return (
      <>
        <p className="sisa">{t.waktunyaKocok}</p>
        <p className="batas">{t.bukaHabis(jamPanjang(grup.revealDeadline))}</p>
      </>
    );
  }
  const batas = fase === "setor" ? grup.contributeDeadline : grup.revealDeadline;
  return (
    <>
      <p className="sisa">{t.tinggal(durasi(batas - sekarang))}</p>
      <p className="batas">{t.sampai(fase === "setor", jamPanjang(batas))}</p>
    </>
  );
}

/** Kalimat potongan dengan huruf besar di depan, untuk layar. Sisa jaminan hanya untuk potongan terbaru. */
function teksPotongan(p: Potongan, setoran: bigint, m: Anggota, sebutSisa: boolean): string {
  const t = kalimatPotongan(
    { ...p, menangPutaranIni: m.won && m.wonRound === p.putaran, pernahMenang: m.won && m.wonRound < p.putaran, sudahAntre: m.deferredRound !== 0 && m.deferredRound < p.putaran },
    setoran,
    sebutSisa ? { jaminan: m.collateral, ditahan: m.withheld } : undefined,
    qusdc,
  );
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function Uangku({
  g,
  m,
  potongan,
  setoran,
  rincian,
  denda,
  ditarik,
}: {
  g: Grup;
  m: Anggota;
  potongan: Potongan[];
  setoran: bigint;
  rincian?: [string, bigint][];
  /** Jumlah yang sudah ditarik ke dompet (temuan 7 uji C1). */
  ditarik?: bigint;
  /** Kalimat denda antrean saat arisan selesai, untuk pembayar atau penerima (D1). */
  denda?: string;
}) {
  // angka yang bisa ditarik dari bisaDitarik, sama dengan tombol tarik (D2). Saat arisan selesai, rincian pelunasan
  // menggantikan baris jaminan dan uang ditahan, supaya baris jumlah di bawahnya tetap singkat.
  const uang = uangkuBisaDitarik(g, m, rincian, ditarik);
  const t = kamus().ui.detail;
  const biasa: [string, string][] = [
    [t.jaminan, qusdc(m.collateral)],
    [t.ditahan, qusdc(m.withheld)],
  ];
  if (m.debt > 0n) biasa.push([t.utang, qusdc(m.debt)]);
  if (m.credit > 0n) biasa.push([t.piutang, qusdc(m.credit)]);
  const baris = uang.rincian ?? biasa;
  return (
    <section className="kartu kartu-utama">
      <h2>{t.uangku}</h2>
      <ul className="daftar">
        {baris.map(([label, nilai]) => (
          <li key={label}>
            <span className="nama">{label}</span>
            <span className="kanan nilai">{nilai}</span>
          </li>
        ))}
      </ul>
      <p className="akibat">{uang.jumlah}</p>
      {uang.catatan.map((c) => <p key={c} className="catatan">{c}</p>)}
      {potongan.length > 0 && (
        <>
          <h2 style={{ marginTop: 16 }}>{t.potongan}</h2>
          <ul className="daftar">
            {potongan.map((p, i) => (
              <li key={p.putaran}>
                <span className="nama">{teksPotongan(p, setoran, m, i === potongan.length - 1)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {/* yang sudah menang tidak lagi antre, walau masuk antrean dan menang di kocok yang sama (D4) */}
      {m.deferredRound !== 0 && !m.won && (
        // keadaan yang sudah terjadi dan tidak bisa diubah lagi: Perhatian (poin N)
        <Pemberitahuan tingkat="perhatian">
          <p>
            <b>{t.antreSejak(m.deferredRound)}</b>{t.antreSejakLanjut}
            {g.status !== 3 && <> {kalimatDendaAntre(m.missCount, setoran, qusdc)}</>}
          </p>
        </Pemberitahuan>
      )}
      {denda && <p className="catatan">{denda}</p>}
    </section>
  );
}

/** Pengumuman undian terakhir. Pemenang melihat ucapan selamat dan rincian uangnya, anggota lain melihat siapa pemenangnya. */
/** Urutan di kartu Selamat: tabel, lalu "Bisa ditarik sekarang" (hanya selama arisan berjalan; sesudah selesai cukup di
 *  Uangku), lalu langkah berikutnya dengan kalimat tenang, lalu catatan kecil. Tanda "!" baru muncul di sepertiga
 *  terakhir fase setor (catatan 6 prediksi grup 2). */
function Pengumuman({
  u,
  grup,
  pemenang,
  nama,
  langkah,
  rincian,
  satuCalon,
  ditarik,
  tidakMembuka,
}: {
  u: Undian;
  grup: Grup;
  pemenang?: Anggota;
  nama: string;
  langkah?: string;
  rincian?: [string, bigint][];
  /** Undian cadangan dengan satu calon: tidak ada yang diacak (temuan 5 uji C1). */
  satuCalon: boolean;
  ditarik?: bigint;
  /** "Tidak membuka amplop: ..." untuk putaran ini, kalimat netral (SPEC.md, risiko anggota terakhir). */
  tidakMembuka?: string;
}) {
  // pemenang = anggota yang sedang melihat layarnya sendiri; angka yang bisa ditarik dari bisaDitarik (D2)
  const r = rincianPengumuman(u, grup, pemenang, rincian, ditarik);
  const { j } = useApp();
  const t = kamus().ui.detail;
  // kartu Selamat terbuka seperti gulungan sekali saja per putaran di HP ini
  const { ref, gulung } = useGulungSekali<HTMLElement>(pemenang ? `kocok:selamat:${j.chainId}:${j.kocok.toLowerCase()}:${grup.id}:${u.putaran}` : undefined);
  return (
    <section ref={ref} className={`pengumuman kartu${pemenang ? ` kartu-utama selamat${gulung ? " gulung" : ""}` : ""}`} aria-live="polite">
      {pemenang ? (
        <>
          <h2>{t.selamat}<span className="tanpa-patah">{t.selamatPutaran(u.putaran)}</span></h2>
          <ul className="daftar">
            {r.baris.map(([label, nilai], i) => (
              <li key={label}>
                <span className="nama">{i === r.baris.length - 1 ? <b>{label}</b> : label}</span>
                <span className={`kanan${i === r.baris.length - 1 ? " nilai" : ""}`}>{nilai}</span>
              </li>
            ))}
          </ul>
          {r.bisaDitarikSekarang && grup.status === STATUS.Active && <p className="akibat">{r.bisaDitarikSekarang}</p>}
          {langkah && <p className="langkah">{langkah}</p>}
          {u.ditahan > 0n && (
            <p className="catatan">{t.ditahanDipakai}</p>
          )}
        </>
      ) : (
        // judul tidak pernah patah di antara "putaran" dan angkanya; nama atau alamat di baris sendiri
        <>
          <h2>{t.pemenang}<span className="tanpa-patah">{t.pemenangPutaran(u.putaran)}</span></h2>
          <p className="pemenang-nama"><b className={/^0x/i.test(nama) ? "alamat-pendek" : undefined}>{nama}</b></p>
        </>
      )}
      {tidakMembuka && <p className="catatan">{tidakMembuka}</p>}
      {u.cadangan && satuCalon && <p className="catatan">{kalimatCalonTunggal(pemenang ? undefined : nama)}</p>}
      {u.cadangan && !satuCalon && (
        <p className="catatan">{t.diundiCadangan(teksCadanganLemah())}</p>
      )}
    </section>
  );
}

/** Nama grup yang hanya disimpan di HP ini. */
function NamaGrup({ id, nama, ubah }: { id: bigint; nama: string | undefined; ubah: (n: string) => void }) {
  const [sunting, setSunting] = useState(false);
  const [teks, setTeks] = useState("");
  const t = kamus().ui;
  if (sunting) {
    return (
      <span className="baris-cari">
        <input type="text" maxLength={30} value={teks} autoFocus onChange={(e) => setTeks(e.target.value)} aria-label={t.detail.namaGrup} />
        <button className="kedua" onClick={() => { ubah(teks); setSunting(false); }}>{t.simpan}</button>
      </span>
    );
  }
  return (
    <>
      <span className="nama">{t.detail.namaGrupHp}<small>{nama ?? t.detail.belumDiberiNama(id.toString())}</small></span>
      <button className="tautan kanan" onClick={() => { setTeks(nama ?? ""); setSunting(true); }}>{nama ? t.detail.ubah : t.detail.beriNama}</button>
    </>
  );
}

export function DetailGrup({ id }: { id: bigint }) {
  const { j, pub, dompet, sambungDompet, simpan } = useApp();
  const { grup, anggota, undian, galat, tidakAda, muat } = useGrup(id);
  const sekarang = useWaktuChain();
  const penjalan = usePenjalan(id); // status direset saat akun berganti atau pindah grup
  const [disalin, setDisalin] = useState(false);
  const [nama, setNama] = useState(() => namaGrup(simpan, j.chainId, id));
  const [saldo, setSaldo] = useState<bigint | undefined>();
  const [potongan, setPotongan] = useState<Potongan[]>([]);
  const [buku, setBuku] = useState<BukuBesar | undefined>();
  // event amplop putaran undian terakhir: siapa yang menyerahkan amplop tapi tidak membukanya
  const [amplop, setAmplop] = useState<{ putaran: number; peristiwa: PeristiwaAmplop[] } | undefined>();
  const akunDompet = dompet?.akun;
  const putaran = grup?.round;
  // saldo token dibaca begitu dompet tersambung, supaya "saldo kurang" tampil sebelum dompet diminta apa pun
  useEffect(() => {
    if (!akunDompet) return setSaldo(undefined);
    let hidup = true;
    // jangan pakai saldo akun lama sementara saldo akun baru dibaca
    setSaldo(undefined);
    void bacaToken(pub, j, akunDompet)
      .then((t) => hidup && setSaldo(t.saldo))
      .catch(() => undefined);
    return () => {
      hidup = false;
    };
  }, [pub, j, akunDompet, putaran, penjalan.sibuk]);
  // setoran yang diambil otomatis saat kocok, untuk akun ini (event DueCovered)
  const status = grup?.status;
  useEffect(() => {
    setPotongan([]);
    if (!akunDompet) return;
    let hidup = true;
    void bacaPotongan(pub, j, id, akunDompet, simpan)
      .then((p) => hidup && setPotongan(p))
      .catch(() => undefined);
    return () => {
      hidup = false;
    };
  }, [pub, j, id, akunDompet, simpan, putaran, status]);
  // grup selesai: buku besar event grup untuk rincian pelunasan (D3); dipakai hanya kalau cocok dengan chain.
  // Dibaca ulang di setiap pemuatan data (15 detik) selama belum cocok: tepat sesudah kocok, log blok terakhir bisa
  // belum tersedia di RPC, atau satu pembacaan gagal (temuan 0 uji C1).
  const [ulangBuku, setUlangBuku] = useState(0);
  const bacaBuku = useRef(false);
  useEffect(() => {
    if (status !== 3) return setBuku(undefined);
    let hidup = true;
    bacaBuku.current = true;
    void bacaPeristiwa(pub, j, id, simpan)
      .then((p) => hidup && setBuku(putarBukuBesar(p, grup!.contribution)))
      .catch(() => undefined)
      .finally(() => {
        if (hidup) bacaBuku.current = false;
      });
    return () => {
      hidup = false;
      bacaBuku.current = false;
    };
  }, [pub, j, id, simpan, status, ulangBuku]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!bacaBuku.current && bukuPerluDibacaUlang(status ?? 0, buku, anggota)) setUlangBuku((n) => n + 1);
  }, [anggota]); // eslint-disable-line react-hooks/exhaustive-deps

  const putaranUndian = undian.at(-1)?.putaran;
  useEffect(() => {
    if (putaranUndian === undefined) return setAmplop(undefined);
    let hidup = true;
    void bacaAmplopPutaran(pub, j, id, putaranUndian, simpan)
      .then((p) => hidup && setAmplop({ putaran: putaranUndian, peristiwa: p }))
      .catch(() => undefined);
    return () => {
      hidup = false;
    };
  }, [pub, j, id, simpan, putaranUndian]);

  const t = kamus().ui.detail;
  if (tidakAda) {
    return (
      <>
        <Bilah judul={kamus().ui.grup(id.toString())} kembali />
        <main className="isi"><Pemberitahuan tingkat="perhatian"><p>{t.tidakAda(id.toString())}</p></Pemberitahuan></main>
      </>
    );
  }
  if (!grup || sekarang === undefined) {
    return (
      <>
        <Bilah judul={kamus().ui.grup(id.toString())} kembali />
        <main className="isi">{galat ? <Pemberitahuan tingkat="perhatian"><p>{galat}</p></Pemberitahuan> : <p>{t.memuat}</p>}</main>
      </>
    );
  }

  const akun = dompet?.akun;
  const saya = akun ? anggota.find((m) => m.address.toLowerCase() === akun.toLowerCase()) : undefined;
  const fase = faseGrup(grup, sekarang);
  const aksi = daftarAksi(grup, saya, sekarang, true, anggota);
  // setelah gabung, "Keluar" bukan tombol utama: yang utama adalah mengajak anggota lain
  const sudahGabung = fase === "menunggu-anggota" && !!saya?.joined;
  const utama = aksi.find((a) => a.utama) ?? (sudahGabung ? undefined : aksi[0]);
  const lain = aksi.filter((a) => a !== utama);
  const butuh = utama?.jenis === "gabung" ? grup.minCollateral : utama?.jenis === "setor" ? grup.contribution : 0n;
  const saldoKurang = butuh > 0n && saldo !== undefined && saldo < butuh;

  // tombol memakai label pendek kalau ada, supaya jumlah uang muat satu baris di 360 px
  const sebagaiTombol = (a: Aksi): Aksi => ({ ...a, label: a.tombol ?? a.label });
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
      }, a.jenis)
      .then(() => muat());

  const kunciLayar = utama?.jenis ?? (sudahGabung ? "ajak" : "tidak-ada");
  const baris = <StatusTransaksi penjalan={penjalan} kunci={kunciLayar} onLanjutTidakStabil={() => utama && jalankan(utama, true)} />;
  const tautanUndangan = `${location.origin}${location.pathname}#/grup/${id}`;
  const salin = () => void navigator.clipboard?.writeText(tautanUndangan).then(() => setDisalin(true));
  const judulGrup = nama ?? t.judulGrup(id.toString());
  const teksAjak = t.ajak(nama, id.toString(), tautanUndangan);
  const ajak = () => {
    const wa = `https://wa.me/?text=${encodeURIComponent(teksAjak)}`;
    if (navigator.share) void navigator.share({ title: judulGrup, text: teksAjak }).catch(() => undefined);
    else window.open(wa, "_blank", "noreferrer");
  };
  const buka = fase === "buka" ? ringkasanBuka(grup, anggota) : undefined;
  const cadangan = undianCadangan(grup, anggota, fase);
  // tidak setor: beri tahu sebelum kocok berapa yang akan diambil dari jaminan atau uang ditahan (temuan 1 uji C1)
  const belumSetor = saya ? peringatanBelumSetor(grup, anggota, saya.address, fase) : undefined;
  const belumBuka = peringatanBelumAdaYangBuka(grup, anggota, fase, sekarang, saya);
  // status dihitung untuk semua anggota sekaligus (urutan kontrak), karena kuota antrean terisi satu per satu (D5)
  const statusPer = new Map(statusDaftarSemua(grup, anggota, fase, sekarang).map((st, i) => [anggota[i]!.address.toLowerCase(), st]));
  const namaDari = (a: Address) =>
    a.toLowerCase() === akun?.toLowerCase() ? kamus().ui.kamu : (namaPanggilan(simpan, j.chainId, a) ?? singkatAlamat(a));
  const terakhir = undian.at(-1);
  // satu calon tersisa: giliran pasti miliknya, bukan undian cadangan yang "kurang acak" (temuan 5 uji C1)
  const undianIni = jenisUndian(grup, anggota, fase);
  const namaGiliran = (i: number) => (anggota[i]!.address.toLowerCase() === akun?.toLowerCase() ? undefined : namaDari(anggota[i]!.address));
  // tidak ada calon tersisa: tidak ada undian, bukan "0 dari 0 sudah buka" dan cara cadangan (temuan 6 uji C1)
  const keteranganUndian =
    undianIni?.jenis === "tunggal"
      ? kalimatCalonTunggal(namaGiliran(undianIni.calon), grup.round)
      : undianIni?.jenis === "antrean"
        ? kalimatTanpaUndian(grup.round, undianIni.pemenang < 0 ? null : namaGiliran(undianIni.pemenang))
        : undefined;
  const bukaTampil = undianIni?.jenis === "undian" ? buka : undefined;
  const bukuSah = buku && bukuCocok(buku, anggota) ? buku : undefined;
  const rincianSaya = bukuSah && saya ? rincianPenarikan(bukuSah, saya.address) : undefined;
  const ditarikSaya = saya ? sudahDitarik(grup, saya, undian, bukuSah) : undefined;
  const tidakMembukaTeks =
    terakhir && amplop?.putaran === terakhir.putaran
      ? kalimatTidakMembuka(tidakMembukaAmplop(terakhir.putaran, terakhir.cadangan, amplop.peristiwa, anggota).map((a) => namaDari(a as Address)))
      : undefined;
  const potonganAkhir = potongan.at(-1);
  // uang ditahan hanya disebut untuk anggota yang sudah menang sebelum putaran itu (temuan 9 uji testnet grup 3)
  const potonganTerakhir =
    potonganAkhir && saya ? { ...potonganAkhir, pernahMenang: saya.won && saya.wonRound < potonganAkhir.putaran } : potonganAkhir;
  const pemenangSaya = saya && terakhir && terakhir.pemenang.toLowerCase() === akun?.toLowerCase() ? saya : undefined;
  const ringkasSelamat = terakhir ? kartuSelamatRingkas(terakhir, grup, pemenangSaya, ditarikSaya) : undefined;
  // undefined = banner lengkap, teks = satu baris riwayat, null = tidak tampil (grup selesai, tidak ada yang diambil)
  const ringkasPotongan = saya && potonganTerakhir ? bannerPotonganRingkas(potonganTerakhir, grup, saya, fase) : undefined;
  const dendaSaya = bukuSah && saya ? kalimatDenda(bukuSah, saya.address, grup.contribution, qusdc, (a) => namaDari(a as Address)) : undefined;
  const sub =
    fase === "menunggu-anggota"
      ? t.subBelumMulai(id.toString())
      : fase === "selesai"
        ? t.subSelesai(id.toString())
        : t.subPutaran(id.toString(), grup.round, grup.size);

  return (
    <>
      <Bilah judul={judulGrup} sub={sub} kembali />
      <main className="isi">
        {terakhir && ringkasSelamat && <p className="riwayat">{ringkasSelamat}</p>}
        {terakhir && !ringkasSelamat && (
          <Pengumuman
            u={terakhir}
            grup={grup}
            pemenang={saya && terakhir.pemenang.toLowerCase() === akun?.toLowerCase() ? saya : undefined}
            nama={namaDari(terakhir.pemenang)}
            langkah={saya ? langkahSesudahMenang(grup, saya) : undefined}
            rincian={rincianSaya}
            satuCalon={satuCalonDiUndian(terakhir, grup, anggota)}
            ditarik={ditarikSaya}
            tidakMembuka={tidakMembukaTeks}
          />
        )}
        {saya && terakhir && potonganTerakhir?.putaran === terakhir.putaran && (
          // pemberitahuan dari kocok terakhir, versi pendek (rincian di Uangku), di bawah kartu Selamat atau Pemenang.
          // Setoran sudah diambil dan tidak bisa diubah lagi, jadi Perhatian, bukan Penting (poin N uji pratinjau
          // desain). Satu baris riwayat kalau sudah tidak ada yang perlu dilakukan (temuan 2 dan 3 uji testnet grup 3)
          ringkasPotongan === null ? null : ringkasPotongan ? (
            <p className="riwayat">{ringkasPotongan}</p>
          ) : (
            <Pemberitahuan tingkat="perhatian">
              <p>{kalimatPotonganPendek(potonganTerakhir)}</p>
            </Pemberitahuan>
          )
        )}
        <section>
          <Hitung grup={grup} sekarang={sekarang} />
          {cadangan && !keteranganUndian && (
            <Pemberitahuan tingkat="perhatian"><p>{teksUndianCadangan()}</p></Pemberitahuan>
          )}
          {belumBuka && (
            // sepertiga terakhir waktu buka, belum ada calon yang membuka: ajak membuka supaya undian tidak memakai cara cadangan
            <Pemberitahuan tingkat="perhatian"><p>{belumBuka}</p></Pemberitahuan>
          )}
          {belumSetor && (
            // waktu setor sudah lewat, tinggal menunggu kocok: Perhatian (poin N)
            <Pemberitahuan tingkat="perhatian"><p>{belumSetor.teks}</p></Pemberitahuan>
          )}
          {saldoKurang && (
            // saldo kurang untuk setor harus diisi sekarang supaya jaminan tidak terpakai: Penting. Untuk gabung belum
            // ada uang yang dipertaruhkan: Perhatian.
            <Pemberitahuan tingkat={utama?.jenis === "setor" ? "bahaya" : "perhatian"}>
              <p>
                {pesanSaldoKurang(j.tokenUji, butuh, saldo!)}
                {j.tokenUji && <> <a href="#/token-uji">{t.ambilTokenUji}</a></>}
              </p>
            </Pemberitahuan>
          )}
          {utama ? (
            <BlokAksi aksi={sebagaiTombol(utama)} penjalan={penjalan} onTekan={() => jalankan(utama)} status={baris} nonaktif={saldoKurang} />
          ) : sudahGabung ? (
            <div>
              <p className="petunjuk"><b>{t.tungguAnggota(grup.size - grup.members.length)}</b></p>
              <button className="utama" onClick={ajak}>{t.ajakAnggota}</button>
              <p className="akibat">{t.kirimUndangan(grup.size)}</p>
              {baris}
            </div>
          ) : !akun ? (
            <>
              <p className="petunjuk">{t.sambungPetunjuk}</p>
              <button className="utama" onClick={() => void sambungDompet()}>{kamus().ui.sambungDompet}</button>
            </>
          ) : belumSetor ? null : (
            <p className="petunjuk">{saya ? t.tidakPerlu : t.bukanAnggota}</p>
          )}
          {(utama?.jenis === "buka" || utama?.jenis === "setor") && <PeringatanAmplop />}
          <PilihDompet />
          {/* status tetap tampil walau tombolnya hilang setelah aksi berhasil */}
          {!utama && !sudahGabung && baris}
          {lain.map((a) =>
            a.jenis === "tarik-hadiah" ? (
              // hadiah adalah uang anggota sendiri: tombol kedua yang jelas, bukan tautan teks
              <div key={a.jenis} className="aksi-kedua">
                <button className="kedua" disabled={penjalan.sibuk} onClick={() => jalankan(a)}>
                  <TeksAngka teks={sebagaiTombol(a).label} />
                </button>
                <p className="kecil">{a.akibat}</p>
                <StatusTransaksi penjalan={penjalan} kunci={a.jenis} lama="sembunyi" />
              </div>
            ) : (
              <div key={a.jenis}>
                <p>
                  <button className="tautan" disabled={penjalan.sibuk} onClick={() => jalankan(a)}>{a.label}</button>
                  <br />
                  <span className="kecil">{a.akibat}</span>
                </p>
                <StatusTransaksi penjalan={penjalan} kunci={a.jenis} lama="sembunyi" />
              </div>
            ),
          )}
        </section>

        {saya && <Uangku g={grup} m={saya} potongan={potongan} setoran={grup.contribution} rincian={rincianSaya} denda={dendaSaya} ditarik={ditarikSaya} />}

        <section className="kartu">
          <h2>{bukaTampil ? bukaTampil.judul : t.anggota(grup.members.length, grup.size)}</h2>
          {keteranganUndian && <p className="sub">{keteranganUndian}</p>}
          {bukaTampil && bukaTampil.total < anggota.length && bukaTampil.sudah > 0 && <p className="sub">{t.sudahAdaBuka}</p>}
          {bukaTampil && bukaTampil.sudah === 0 && (
            <p className="sub">{teksCadanganBelumBuka()}</p>
          )}
          <ul className="daftar">
            {urutkanAnggota(anggota, akun).map((m) => (
              <BarisAnggota key={m.address} alamat={m.address} kamu={m.address.toLowerCase() === akun?.toLowerCase()} status={statusPer.get(m.address.toLowerCase())} />
            ))}
          </ul>
        </section>

        {undian.length > 0 && (
          <section className="kartu">
            <h2>{t.giliranKeluar}</h2>
            <ul className="daftar">
              {undian.map((u) => (
                <li key={u.putaran}>
                  <span className="nama">{t.giliranPutaran(u.putaran, namaDari(u.pemenang))}</span>
                  {u.cadangan && <span className="kanan kecil">{t.caraCadangan}</span>}
                  {menangLewatAntrean(u, anggota) && <span className="kanan kecil">{t.lewatAntrean}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="kartu">
          <h2>{t.aturan}</h2>
          <ul className="daftar">
            <li>
              <NamaGrup id={id} nama={nama} ubah={(n) => setNama(simpanNamaGrup(simpan, j.chainId, id, n))} />
            </li>
            <li><span className="nama">{t.setoran}</span><span className="kanan nilai">{qusdc(grup.contribution)}</span></li>
            <li><span className="nama">{t.jaminanMinimal}</span><span className="kanan nilai">{qusdc(grup.minCollateral)}</span></li>
            <li><span className="nama">{t.waktuSetor}</span><span className="kanan">{grup.period ? durasi(grup.period) : "-"}</span></li>
            <li><span className="nama">{t.waktuBuka}</span><span className="kanan">{grup.revealWindow ? durasi(grup.revealWindow) : "-"}</span></li>
            <li><span className="nama">{t.upah}</span><span className="kanan">{persen(grup.feeBps)}</span></li>
            <li>
              <span className="nama">{t.jaminanPemenang}</span>
              <span className="kanan">{grup.coverageBps === 10_000 ? t.penuh : `! ${persen(grup.coverageBps)}`}</span>
            </li>
          </ul>
          <p className="catatan">
            {t.kontrakResmi}<span className="alamat-penuh">{j.kocok}</span>
          </p>
        </section>

        {/* hanya selama grup masih menerima anggota: belum penuh dan belum berjalan */}
        {fase === "menunggu-anggota" && grup.members.length < grup.size && (
        <section>
          <h2>{t.ajakAnggota}</h2>
          <p className="sub">{t.ajakSub}</p>
          <button className="kedua" onClick={salin}>{disalin ? t.disalin : kamus().ui.salinUndangan}</button>
          <p>
            <a className="tautan-sendiri" href={`https://wa.me/?text=${encodeURIComponent(teksAjak)}`} target="_blank" rel="noreferrer">
              {kamus().ui.kirimWa}
            </a>
          </p>
        </section>
        )}
      </main>
    </>
  );
}
