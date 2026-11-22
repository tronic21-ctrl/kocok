// English dictionary. Same keys as id.ts (type Kamus): a missing or extra key fails the type check.
// Plain English, short sentences, for people who have never used crypto. No em dash. Glossary in
// docs/desain/desain-kocok.md (arisan, round, contribute, collateral, held funds, envelope, draw, queue, ...).
import type { Kamus } from "./id.ts";

/** "a", "a and b", "a, b, and c". */
const daftar = (xs: string[]) => (xs.length <= 2 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")}, and ${xs.at(-1)}`);
const hurufBesar = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** "1 day", "2 days". */
const jamak = (n: number | string, satu: string, banyak: string) => `${n} ${String(n) === "1" ? satu : banyak}`;

export const en: Kamus = {
  kode: "en",
  pilihBahasa: "Language",
  daftar,

  angka: { ribuan: ",", desimal: "." },

  waktu: {
    lokal: "en-GB",
    pemisahJam: ":",
    hari: (n) => jamak(n, "day", "days"),
    jam: (n) => jamak(n, "hour", "hours"),
    menit: (n) => jamak(n, "minute", "minutes"),
    kurangSemenit: "less than 1 minute",
    lagi: (d) => `${d} left`,
    sudahLewat: "already passed",
    pendek: (hari, jam, zona) => `${hari} ${jam} ${zona}`,
    panjang: (hari, tanggal, bulan, jam, zona) => `${hari} ${tanggal} ${bulan}, at ${jam} ${zona}`,
  },

  masukan: {
    kosong: "Enter a number first.",
    minus: "The number can't be negative.",
    bulatTanpaDesimal: "Write a whole number, without a decimal point.",
    maksDesimal: (d) => `At most ${d} digits after the decimal point.`,
    bulatTanpaPemisah: "Write a whole number, without commas or points.",
    pakaiDesimal: (benar) => `Write ${benar} for decimals. Commas are only for thousands, for example 1,000.`,
    salah: "This number isn't right. Use a comma for thousands and a point for decimals, for example 1,000 or 100.5.",
    durasi: "Write a number and a unit: minutes, hours, or days. For example 2 days or 30 minutes.",
    tanpaSatuan: (a) => `Minutes, hours, or days? Write for example ${a} hours or ${a} days.`,
    satuan: { menit: ["minutes", "minute", "mins", "min", "m"], jam: ["hours", "hour", "hrs", "hr", "h"], hari: ["days", "day", "d"] },
    tulisSatuan: {
      menit: (n) => (n === "1" ? "minute" : "minutes"),
      jam: (n) => (n === "1" ? "hour" : "hours"),
      hari: (n) => (n === "1" ? "day" : "days"),
    },
  },

  galat: {
    kontrak: {
      AlreadyJoined: "You have already joined this group.",
      AlreadyPaid: "You have already contributed for this round.",
      AlreadyRevealed: "Your envelope for this round is already open.",
      BadReveal: "This envelope doesn't match the one you handed in when you contributed. Nothing was sent.",
      CollateralTooLow: "The collateral is below the group's minimum.",
      GroupFull: "The group is full.",
      InvalidParams: "These group settings don't follow the contract rules. Check the fields above again.",
      MemberExpelled: "You were removed from this group because the queue was full.",
      MissingCommitment: "Your envelope isn't ready. Contribute again from the app.",
      NotCandidate: "You are not in this round's draw, so there is no envelope to open.",
      NotMember: "You are not a member of this group.",
      NothingToWithdraw: "There is no money to withdraw.",
      ReentrancyGuardReentrantCall: "The contract refused the transaction for safety. Try again.",
      TooEarly: "It's too early. Wait until the next step starts.",
      TooLate: "The time for this step has passed.",
      TransferShortfall: "The contract received fewer tokens than it should. This token can't be used.",
      WrongStatus: "This step isn't possible in the group's current state.",
    },
    pindahGagal: (s) => `Moving ${s} failed. Check your ${s} balance and approval.`,
    dibatalkan: "You cancelled in your wallet. Nothing was sent.",
    saldoKurang: (s) => `Not enough ${s}.`,
    izinKurang: (s) => `Kocok isn't allowed to take enough ${s}. Repeat the approval step.`,
    biayaKurang: "Not enough QIE to pay the transaction fee.",
    jaringanLain: "Your wallet is on another network. Switch to the QIE network first.",
    jaringanBermasalah: "The network is having trouble. Try again in a moment.",
    gagal: (t) => `Transaction failed: ${t}`,
    pindahJaringan: (label) => `Switch your wallet to ${label} first.`,
    dompetTanpaAlamat: "The wallet didn't give an address.",
    dompetBawaan: "Wallet in this browser",
  },

  langkah: {
    ujiDompet: "We ask you to sign twice to check that your wallet always makes the same envelope, so it can be opened again from another phone.",
    tidakStabil: "This wallet makes signatures that change each time. Your envelope can only be opened from this phone.",
    tidakCocok: "The envelope can't be opened from this device. Open it from the phone or wallet app you used to contribute. Nothing was sent.",
    belumPasti: "The network hasn't confirmed yet. Check the transaction in the explorer before you try again.",
    dibatalkan: "The transaction was cancelled in your wallet. No money moved through Kocok.",
    diganti: "The transaction was replaced by another one in your wallet. This step didn't happen.",
    gagalJaringan: "The transaction failed on the network. Your money didn't move.",
    belumMulai: "The group hasn't started, so there is no envelope for this round yet.",
    izinkan: (j) => `Allow Kocok to take ${j} (exactly, no more)`,
    buatGrup: "Create a new group",
    nomorTidakTerbaca: "The group was created, but its number couldn't be read. Check the explorer.",
    gabung: (j) => `Join and deposit ${j} collateral`,
    keluar: "Leave and take back collateral",
    tandaAmplop: "Sign your secret envelope",
    tandaUji: (p) => `Test signature. ${p}`,
    setor: (j, n) => `Contribute ${j} for round ${n}`,
    tandaBuka: "Sign the envelope to open it",
    mencocokkan: "Checking the envelope",
    buka: "Open envelope",
    kocok: "Draw now",
    tarikHadiah: "Withdraw payout",
    tarikSisa: "Withdraw all remaining money",
    tokenUjiTestnet: "Test tokens only exist on testnet.",
    ambilToken: (j) => `Get ${j} test tokens`,
    pesanTidakDikenal: "This message isn't recognised. Copy the whole message from @kocok_arisan_bot, including its first line.",
    alamatBeda: "The address in the message is different from the connected wallet. Connect the wallet with the same address.",
    kedaluwarsa: "The message has expired. Send /tautkan to the bot again.",
    tandaTautan: "Sign the Telegram link message",
  },

  aksi: {
    bukaTidakWajib: {
      label: "Open envelope (optional)",
      petunjuk: "You are the only one who hasn't had a turn.",
      akibat: "Open it or not, you still get this round's turn, with no penalty.",
      penjelasan: "You are the only one who hasn't had a turn. Open it or not, you still get this round's turn, with no penalty.",
    },
    buka: {
      label: "Open envelope",
      petunjuk: "Tap once, then approve in your wallet.",
      akibat: (batas, denda) =>
        `If you haven't opened it by ${batas} while other members open theirs, you are not in this round's draw` +
        (denda ? ` and you pay a penalty of ${denda}.` : "."),
      penjelasan: (denda) =>
        denda
          ? `If you don't open it before the deadline while other members open theirs, you are not in the draw and you pay a penalty of ${denda}.`
          : "If you don't open it before the deadline while other members open theirs, you are not in this round's draw.",
    },
    setor: {
      label: (j) => `Contribute ${j}`,
      tombol: () => undefined,
      petunjuk: "Tap, then approve each step in your wallet.",
      sampai: (batas) => `If you don't contribute by ${batas}`,
      akibatAntre: (batas, akibat) => `If you don't contribute by ${batas}, ${akibat}.`,
      kalauTidak: "If you don't contribute",
      penjelasanMenang: (kalimat) => `You already had your turn. Your contribution keeps the arisan going. ${kalimat}`,
      penjelasanAntre: "You are in the queue. Contributing stops your debt from growing.",
      penjelasan: "Your contribution goes into this round's collected money, and your envelope joins the draw.",
    },
    kocok: {
      label: "Draw now",
      petunjuk: "The time to open envelopes is over. Anyone can tap this button.",
      akibat: "You pay a small QIE fee and receive the draw fee from the group.",
      penjelasan: "The time to open envelopes is over. Anyone can tap this button. You pay a small QIE fee and receive the group's draw fee.",
    },
    gabung: {
      label: (j) => `Join with ${j} collateral`,
      tombol: (j) => `Join, deposit ${j}`,
      petunjuk: (s) => `There are 2 steps in your wallet: allow ${s}, then join.`,
      akibat: "Collateral is held by the contract, not by the organizer. You can take it back while the group isn't full.",
      penjelasan: "Collateral is held by the contract, not by the organizer. While the group isn't full, you can leave and take it back.",
    },
    keluar: {
      label: "Leave and take back collateral",
      petunjuk: "Possible while the group isn't full.",
      akibat: "If you leave, all your collateral goes back to your wallet.",
      penjelasan: "Possible while the group isn't full. If you leave, all your collateral goes back to your wallet.",
    },
    tarikHadiah: {
      label: (j) => `Withdraw payout ${j}`,
      // label lengkap patah dua baris di 360 px; kalimat di bawah tombol tetap menyebut payout
      tombol: (j) => `Withdraw ${j}`,
      petunjuk: "Tap, then approve in your wallet.",
    },
    tarikSisa: {
      label: (j) => `Withdraw all remaining money ${j}`,
      tombol: (j) => `Withdraw ${j}`,
      petunjuk: "Tap, then approve in your wallet.",
      penjelasan: (akibat) => `The arisan is over. ${akibat}`,
    },
  },

  periksa: {
    ukuran: "A group needs 3 to 20 members.",
    setoran: "The contribution must be more than 0.",
    jaminan: "The minimum collateral must be the same as or more than the contribution.",
    waktuSetor: (d) => `Time to contribute is at least ${d}.`,
    waktuBuka: (d) => `Time to open envelopes is at least ${d}.`,
    fasePanjang: "One step can last at most 90 days.",
    fee: "The draw fee is at most 2%.",
    coverage: (n, min) => `Collateral for winners with ${n} members must be between ${min} and 100%.`,
    setorPendek: "Time to contribute is under 24 hours. Members who only check their phone once a day can miss it, and their collateral gets used.",
    bukaPendek: "Time to open envelopes is under 24 hours. Members who miss it are not in that round's draw if other members open their envelopes.",
    coverageRendah: (p) =>
      `Collateral for winners ${p}: early winners only secure ${p} of their remaining contributions. ` +
      "If one of them runs off, the other members cover the shortfall until the group ends.",
    lamaArisan: (d, n, lebih3Bulan) =>
      `The arisan takes about ${d} (${n} rounds), counted from when the group is full. ` +
      "It can take a little longer, because the next round only starts when someone taps Draw (usually the Kocok bot) after the time to open envelopes is over." +
      (lebih3Bulan ? " That is more than 3 months. Make sure every member can keep contributing that long." : ""),
    ringkasan: {
      putaran: (n) => `${n} members, ${n} rounds. Each round one person gets the payout.`,
      setoran: (j) => `Contribution of ${j} per round.`,
      jaminan: (j) => `Collateral of ${j} per member, deposited when joining.`,
      terkumpul: (pot, fee, upah) => `If everyone contributes, ${pot} is collected per round, minus a draw fee of ${fee} (${upah}).`,
      waktu: (setor, buka) => `${hurufBesar(setor)} to contribute, then ${buka} to open envelopes, each round.`,
      coverage: (c) => `Collateral for winners: ${c} of their remaining contributions.`,
    },
  },

  uang: {
    butuh: (butuh, saldo) => `You need ${butuh}, your balance is ${saldo}.`,
    saldoKurangUji: (rincian) => `Balance too low, get test tokens first. ${rincian}`,
    saldoKurang: (simbol, rincian) => `Not enough ${simbol}. ${rincian}`,
    setoranMasuk: (n) => `Your contribution for round ${n} is in.`,
    langkahBerikutnya: (j, n, batas) =>
      `Next step: contribute ${j} for round ${n} before ${batas}. ` + "Winners keep contributing until the arisan is over.",
    bisaDitarik: (jumlah, keterangan, ditarik) =>
      `Available to withdraw now: ${jumlah}${keterangan ? ` (${keterangan})` : ""}${ditarik ? `. You have withdrawn ${ditarik}.` : ""}`,
    sudahDitarik: (j) => `You have withdrawn ${j}.`,
    tertunda: (j, alasan) =>
      `payout of ${j} waits until the arisan is over because ${alasan === "utang" ? "you still have a debt" : "you are in the queue"}`,
    hurufBesar,
    pengumuman: {
      terkumpul: (n) => `Collected in round ${n}`,
      upah: "Draw fee",
      ditahan: "Held funds",
      hadiah: "Payout this round",
    },
    selamatRingkas: (n) => `Round ${n}: you got your turn.`,
    potonganRingkas: (n) => `Round ${n}: your contribution was taken automatically at the draw.`,
    potonganKosongRingkas: (n, pernahMenang) =>
      `Round ${n}: there was nothing left in your ${pernahMenang ? "held funds or collateral" : "collateral"} to take at the draw.`,
  },

  status: {
    dikeluarkan: "Removed",
    sudahGabung: "Joined",
    giliran: (n) => ` (turn in round ${n})`,
    sudahSetor: (giliran) => `Contributed${giliran}`,
    antreBelumSetor: "In queue, not contributed",
    belumSetor: (giliran) => `Not contributed yet${giliran}`,
    sudahDapat: (n) => `Had a turn (round ${n})`,
    selesai: "Finished",
    menangAntrean: "Gets this round's turn through the queue",
    antreLaluMenang: "Joins the queue at the draw, then gets this round's turn",
    masukAntrean: "Joins the queue at the draw (not enough collateral)",
    keluarSaatKocok: "Removed at the draw (queue full)",
    ikutCadangan: "In the fallback draw",
    antre: "In queue",
    sudahBuka: "Opened",
    belumBukaTidakWajib: "Not opened (optional)",
    belumBuka: "Not opened yet",
    tidakSetorBuka: "Didn't contribute, taken from collateral at the draw",
    antreSiap: "In queue, no turn this round",
    ikutUndian: "In the draw",
    tidakIkut: "Not in the draw",
    sudahBukaJudul: (sudah, total) => `${sudah} of ${total} opened`,
    calonTunggal: (nama, putaran) => {
      const giliran = putaran ? `the turn in round ${putaran}` : "this turn";
      return nama ? `${nama} is the only candidate, so ${giliran} is theirs for sure.` : `You are the only candidate, so ${giliran} is yours for sure.`;
    },
    tanpaUndian: (putaran, nama) => {
      const awal = "There is no draw this round.";
      if (nama === null) return awal;
      return `${awal} The turn in round ${putaran} goes to ${nama === undefined ? "you" : nama} through the queue.`;
    },
  },

  belumSetor: {
    dariDitahan: "your held funds",
    namaDitahan: "held funds",
    dariJaminan: "your collateral",
    namaJaminan: "collateral",
    sisa: (j) => `(${j} left)`,
    sisaBanyak: (bagian) => `(left: ${bagian.map(([n, j]) => `${n} ${j}`).join(", ")})`,
    bagianAmbil: (j, dari) => `${j} from ${dari}`,
    gabungAmbil: (xs) => xs.join(" and "),
    ambilKurang: (c, rincian, sisa) => `of the ${c} contribution, ${rincian} will be taken ${sisa}`,
    ambilSatu: (c, dari, sisa) => `the ${c} contribution will be taken from ${dari} ${sisa}`,
    ambilBanyak: (c, rincian, sisa) => `the ${c} contribution will be taken as ${rincian} ${sisa}`,
    menangHabis: (n, c) =>
      `You didn't contribute in round ${n}. At the draw, the ${c} contribution becomes your debt, because your held funds and collateral are used up.`,
    menang: (n, ambil, kurang) =>
      `You didn't contribute in round ${n}. At the draw, ${ambil}${kurang ? `, and the missing ${kurang} becomes your debt.` : "."}`,
    antreMenang: (n, ambil, kurang, denda) =>
      `You are in the queue and didn't contribute in round ${n}. At the draw, you still get this round's turn through the queue` +
      (ambil ? `, ${ambil}` : "") +
      (kurang ? `, but the missing ${kurang} makes the money you receive smaller` : "") +
      (denda ? `, and your queue penalty grows by ${denda}` : "") +
      ".",
    antreHabis: (n, akibat) => `You are in the queue and didn't contribute in round ${n}. At the draw, ${akibat}.`,
    antre: (n, ambil, kurang, denda) =>
      `You are in the queue and didn't contribute in round ${n}. At the draw, ${ambil}` +
      (kurang ? `, the missing ${kurang} becomes your debt,` : ",") +
      (denda ? ` and your queue penalty grows by ${denda}` : " with no extra debt") +
      ".",
    keluar: (n, hangus) =>
      `You didn't contribute in round ${n} and your collateral isn't enough, while the queue is already full. At the draw, you are removed from the group` +
      (hangus ? ` and your remaining collateral of ${hangus} goes into this round's collected money.` : "."),
    antreLaluMenang: (n, habis, ambil, kurang, denda) =>
      `You didn't contribute in round ${n} and your collateral is ${habis ? "used up" : "not enough"}. At the draw, ` +
      (ambil ? `${ambil}, ` : "") +
      `you join the queue, then still get this round's turn because there is no other candidate. The missing ${kurang} ` +
      `makes this round's collected money smaller, and there is a queue penalty of ${denda} for each round you don't contribute, including rounds covered by collateral.`,
    masukAntre: (n, habis, ambil, kurang, c, denda) =>
      `You didn't contribute in round ${n} and your collateral is ${habis ? "used up" : "not enough"}. At the draw, ` +
      (ambil ? `${ambil}, the missing ${kurang} becomes your debt` : `the ${c} contribution becomes your debt`) +
      `, and you move to the end of the queue. You still get a turn, last, with a queue penalty of ${denda} for each round you don't contribute, including rounds covered by collateral.`,
    akhir: (ambil, dicatat) => ` At the draw, ${ambil}. ${dicatat}`,
    calonTunggal: (n, ambil) =>
      `You didn't contribute in round ${n}. At the draw, ${ambil}. You still get this round's turn because you are the only candidate.`,
    sudahAdaBuka: (n, akhir) => `You didn't contribute in round ${n}, so you are not in the draw.${akhir}`,
    faseBuka: (n, akhir) => `You didn't contribute in round ${n}, so you are not in the draw, unless nobody opens an envelope by the deadline.${akhir}`,
    cadangan: (n, akhir) => `You didn't contribute in round ${n}, but nobody opened an envelope, so you are still in the fallback draw.${akhir}`,
  },

  kalimat: {
    sambung: (awal, teks) => `${awal}, ${teks}`,
    sambungJadi: (awal, teks) => `${awal}, so ${teks}`,
    antreUmum: "you move to the end of the queue (or are removed if the queue is full)",
    antrePenuhSisa: "and the queue is full, so you are removed from the group and your remaining collateral goes into this round's collected money",
    antrePenuh: "you are removed from the group because the queue is full",
    antreSatu: (denda) =>
      "you join the queue, but still get this round's turn because you are the only one who hasn't had a turn. " +
      `The missing contribution makes this round's collected money smaller, and there is a queue penalty of ${denda} for ` +
      "each round you don't contribute, including rounds covered by collateral",
    antreBiasa: (denda) =>
      "you move to the end of the queue: you still get a turn, last, but the missing contribution " +
      `becomes debt and there is a queue penalty of ${denda} for each round you don't contribute, including rounds covered by collateral`,
    dariDitahan: "the contribution is taken from your held funds",
    utangSemua: "the whole contribution becomes your debt, taken from your payout",
    dariDitahanJaminan: "the contribution is taken from your held funds, and the rest from your collateral",
    dariJaminan: "the contribution is taken from your collateral",
    kurangJadiUtang: (dari) => `${dari}, and the shortfall becomes your debt`,
    tidakCukup: (dari) => `${dari}, but it isn't enough`,
    jaminanHabis: "Your collateral is used up. ",
    tidakSetor: (awal, syarat, sumber) => `${awal}${syarat}, ${sumber}.`,
    tarikHadiahDitahan: "Your payout moves to your wallet. The held part still secures your next contributions.",
    tarikHadiah: "Your payout moves to your wallet.",
    sisaJaminan: "collateral",
    sisaDitahan: "held funds",
    sisaHadiah: "payout not yet withdrawn",
    pindahKeDompet: (daftarUang) => `${hurufBesar(daftarUang)} moves to your wallet.`,
    pesertaCadangan: "Who is in it: everyone who hasn't had a turn and isn't in the queue, including those who didn't contribute but whose contribution was covered by collateral.",
    cadanganLemah: "The fallback method is weaker: the result can be known or arranged before the draw.",
    undianCadangan: (peserta, lemah) => `Nobody opened an envelope. The draw uses the fallback method. ${peserta} ${lemah}`,
    belumAdaYangBuka: (batas, bisaBuka, lemah) => {
      const cadangan = `If nobody opens one by the deadline, the draw uses the fallback method. ${lemah}`;
      return bisaBuka
        ? `Nobody has opened an envelope yet. Open yours before ${batas} so the draw doesn't use the fallback method. ${cadangan}`
        : `Nobody has opened an envelope yet. ${cadangan} One opened envelope is enough to avoid the fallback method.`;
    },
    cadanganBelumBuka: (peserta, lemah) =>
      `If nobody opens an envelope by the deadline, the draw uses the fallback method. ${peserta} ${lemah} ` +
      "One opened envelope is enough to avoid the fallback method.",
    potonganPendek: (n, diambil, pernahMenang) =>
      (diambil
        ? `You didn't contribute in round ${n}, so your contribution was taken automatically at the draw.`
        : `You didn't contribute in round ${n}, and there was nothing left in your ${pernahMenang ? "held funds or collateral" : "collateral"} to take at the draw.`) +
      ' Details are in "Contributions taken automatically".',
    potonganDariDitahan: "from your held funds",
    potonganDariJaminan: "from your collateral",
    potonganSetoran: (j) => `the ${j} contribution`,
    potonganKurangnya: (j) => `the missing ${j}`,
    potonganMenang: (apa) => `Because you won this round, ${apa} doesn't become debt, but the money you receive is smaller by that amount.`,
    potonganUtang: (apa) => `${hurufBesar(apa)} becomes your debt, taken from your payout.`,
    potonganHabis: (n, pernahMenang, akibat) =>
      `you didn't contribute in round ${n}, and your ${pernahMenang ? "collateral and held funds are" : "collateral is"} used up. ` + akibat,
    potonganSatu: (n, c, dari) => `you didn't contribute in round ${n}, so the ${c} contribution was taken ${dari}.`,
    potonganBagian: (j, dari) => `${j} ${dari}`,
    potonganGabung: (xs) => xs.join(" and "),
    potonganLunas: (n, c, rincian) => `you didn't contribute in round ${n}, so the ${c} contribution was taken as ${rincian}.`,
    potonganKurang: (n, c, rincian, akibat) =>
      `you didn't contribute in round ${n}, so of the ${c} contribution, ${rincian} was taken. ` + akibat,
    potonganSisa: (jaminan, ditahan) => ` Your collateral is now ${jaminan}${ditahan ? `, held funds ${ditahan}` : ""}.`,
    tidakMembuka: (nama) => `Did not open their envelope: ${daftar(nama)}.`,
  },

  buku: {
    rincian: {
      jaminan: "collateral",
      ditahan: "held funds",
      hadiah: "payout",
      sisaTerkumpul: "share of leftover collected money",
      piutang: "repayment owed to you",
      bagianDenda: "share of queue penalties",
      utang: "debt repayment",
      denda: "queue penalty",
    },
    dikurangi: (tambah, kurang) => `${tambah}, minus ${kurang}`,
    aturanDenda:
      "If a member's collateral runs out, they move to the queue and get their turn last. When the arisan is over, they " +
      "pay a penalty of 10% of the contribution for each round they didn't contribute, including rounds covered by collateral and " +
      "their own turn. The penalty goes to the members who covered their missing contributions.",
    sepuluhPersen: (j) => `10% of the contribution (${j})`,
    dicatatHabis: (sesudahKocok, denda) =>
      `${sesudahKocok ? "Your collateral is used up." : "After that your collateral is used up."} If you don't contribute next round, ` +
      `you join the queue, and each round you don't contribute, including this one, has a penalty of ${denda} when the arisan is over.`,
    dicatat: (denda) =>
      "This round is counted. If your collateral later runs out and you join the queue, each round you don't contribute, " +
      `including this one, has a penalty of ${denda} when the arisan is over.`,
    tidakSetorAntre: (setoran, denda) => `your debt grows by ${setoran} and your queue penalty grows by ${denda}`,
    dendaAntre: (n, j) =>
      "When the arisan is over, you pay a queue penalty of 10% of the contribution for each round you didn't contribute, including rounds covered by collateral " +
      `(so far ${n} times, ${j}). ` +
      "The penalty goes to the members who covered your missing contributions.",
    dendaBayar: (j, n, terbatas, cara, kepada, banyakPembayar) =>
      `A queue penalty of ${j} was taken from your money: 10% of the contribution for each round you didn't contribute, including rounds covered by collateral ` +
      `(${n} times${terbatas ? ", limited to what you had left" : ""}). ` +
      (cara === "piutang"
        ? `It goes to ${daftar(kepada)}, who covered ${banyakPembayar ? "the queued members'" : "your"} missing contributions.`
        : `It is shared equally between ${daftar(kepada)}, the members who were not in the queue.`),
    dendaTerima: (j, dari, cara) =>
      `You receive a ${j} share of queue penalties from ${daftar(dari)}, ` +
      (cara === "piutang" ? `because you covered their missing contributions.` : "shared equally between the members who were not in the queue."),
  },

  situs: {
    penting: (situs) =>
      situs
        ? `Only sign "Amplop Kocok" on ${situs}. Anyone who holds that signature knows what is in your envelope.`
        : `Only sign "Amplop Kocok" in the official Kocok app. Anyone who holds that signature knows what is in your envelope.`,
  },

  ui: {
    menunggu: "Waiting...",
    sambungDompet: "Connect wallet",
    simpan: "Save",
    batal: "Cancel",
    kamu: "You",
    tekanSekali: "Tap once, then approve in your wallet.",
    kirimWa: "Send via WhatsApp",
    salinUndangan: "Copy invite link",
    grup: (id) => `Group ${id}`,
    info: { Perhatian: "Note", Penting: "Important", Beres: "Done" },
    komponen: {
      perluPerhatian: "Needs attention: ",
      kembali: "Back to home",
      keadaan: {
        "menunggu-dompet": "Waiting for approval in your wallet",
        terkirim: "Sent, waiting for a block",
        berhasil: "Done",
        dibatalkan: "Cancelled",
        gagal: "Failed",
      },
      namaAksi: {
        gabung: "join",
        keluar: "leave",
        setor: "contribute",
        buka: "open envelope",
        kocok: "draw",
        "tarik-hadiah": "withdraw payout",
        "tarik-sisa": "withdraw remaining money",
      },
      terakhir: (nama, hasil) => `Last action: ${nama}, ${hasil === "gagal" ? "failed" : hasil === "berhasil" ? "done" : "not finished"}.`,
      lihatBukti: "See proof",
      langkahKe: (a, b) => `Step ${a} of ${b}: `,
      lanjutTidakStabil: "If you continue, don't clear this phone's browser data until this round's envelope is opened.",
      lanjutHpIni: "Continue, open the envelope only from this phone",
      cobaLagi: "Try again",
      kodePanjang: (label) => ` Your wallet will show a long code. That is normal. Make sure the network is ${label}.`,
      bukanResmi: "This is not the official Kocok site.",
      situsResmi: (s) => ` Official site: ${s}. Don't sign anything here.`,
      penting: "Important:",
      tanpaDompet: "This browser has no wallet yet.",
      tanpaDompetBuka: " Open the same page from the wallet app on your phone:",
      tanpaDompetLangkah: [
        '1. Tap "Copy link" below.',
        "2. Open your wallet app, for example MetaMask or OKX Wallet.",
        "3. Go to the Browser menu (called Discover in OKX), then paste the link in the address bar.",
      ],
      linkDisalin: "Link copied",
      salinLink: "Copy link",
      laptop: "On a laptop, install a wallet extension such as Rabby, then reload this page.",
      pilihDompet: "Choose a wallet",
      namaPanggilan: "Nickname",
      ubahNama: "change name",
      beriNama: "add name",
      namaKembar: (alamat) => `! This name is also used for ${alamat.join(", ")}`,
      pesanDompetIndonesia: "Your wallet will show the message in Indonesian. That is on purpose: the text is part of what you sign, so it stays the same in every language.",
    },
    beranda: {
      fase: {
        "menunggu-anggota": "Waiting for members",
        setor: "Time to contribute",
        buka: "Time to open envelopes",
        "siap-dikocok": "Waiting for the draw",
        selesai: "Finished",
      },
      singkat: {
        buka: "! Open envelope",
        setor: "! Not contributed",
        kocok: "Ready to draw",
        "tarik-hadiah": "Payout ready",
        "tarik-sisa": "Withdraw money",
        gabung: "Can join",
        keluar: "Waiting for members",
      },
      tagline: "The arisan (rotating savings group) where no one can run off with the money",
      amplopBelum: "Your envelope isn't open yet",
      grupPutaran: (id, n) => `Group ${id}, round ${n}`,
      sambungPetunjuk: "Connect your wallet to see your groups, contribute, and open envelopes.",
      bukaGrup: "Open a group",
      bukaGrupSub: "Open the invite link from the organizer, or type the group number here.",
      nomorGrup: "Group number",
      buka: "Open",
      grupku: "My groups",
      dompet: (a) => `Wallet ${a}`,
      mencari: (p) => `Looking for your groups... ${p}%`,
      belumAda: "No groups yet. Ask the arisan organizer for an invite link.",
      lihat: "View",
      buatGrup: "Create a new group",
      untukKetua: "For the arisan organizer",
      telegram: "Reminders on Telegram",
      telegramSub: "Link your wallet to @kocok_arisan_bot",
      tokenUji: "Test tokens",
      tokenUjiSub: "Only for trying things out, worth nothing",
    },
    buat: {
      lainnya: "Other, e.g. 2 days",
      lainnyaLabel: "Other length of time, with a unit of minutes, hours, or days",
      lainnyaBantuan: "Other: write a number and a unit, for example 2 days, 1 hour, or 30 minutes.",
      sudahDibuat: "Group created",
      nomorGrup: (id) => `Group number ${id}`,
      siap: (nama) => `${nama} is ready`,
      kirimKeAnggota: (n) => `Send this link to the members. The arisan starts once ${n} people have joined.`,
      ketuaGabung: "The organizer also has to join through this link to take part in the arisan.",
      ajakWa: (id, url) => `Join Kocok arisan group ${id}: ${url}`,
      bukaGrup: (id) => `Open group ${id}`,
      judul: "Create a new group",
      sub: "For the arisan organizer",
      nama: "Group name (optional)",
      namaContoh: "For example Arisan Papalele Tual",
      namaBantuan: "Only saved on this phone, not sent to the network. Members can give their own name on their phones.",
      ukuran: "Number of members",
      ukuranBantuan: "3 to 20 people. The number of rounds is the same as the number of members.",
      setoran: (s) => `Contribution per round (${s})`,
      setoranBantuan: "Comma for thousands, point for decimals. Example: 1,000 or 100.5.",
      jaminan: (s) => `Minimum collateral (${s})`,
      samaSetoran: (j) => (j === undefined ? "Same as the contribution" : `Same as the contribution (${j})`),
      jaminanBantuan: "Each member deposits it when joining. It covers missed contributions. At least the same as the contribution.",
      waktuSetor: "Time to contribute",
      waktuBuka: "Time to open envelopes",
      palingCepat: (d) => `At least ${d}.`,
      upah: "Draw fee (%)",
      upahBantuan: "Taken from the money collected each round for whoever taps Draw (usually the Kocok bot). At most 2%, for example 0.5.",
      jaminanPemenang: "Collateral for winners:",
      palingAman: " (safest)",
      belumBenar: "the number isn't right yet",
      lanjutan: "Advanced: collateral for winners below 100%",
      coverage: "Collateral for winners (%)",
      coverageBantuan:
        "Default 100%: after their turn, a winner's remaining contributions are fully secured, so nobody can run off with other people's money. " +
        "Below 100%, early winners get more money up front, but if one of them stops contributing, the other members cover the shortfall until the group ends.",
      coverageMin: (n, min) => `Lowest for ${n} members: ${min}.`,
      adaSalah: "Some numbers aren't right yet. Look for the ! marks above.",
      ringkasan: "Group summary",
      periksa: "Check once more",
      tidakBisaDiubah: "The rules can't be changed after the group is created.",
      sambungUntukBuat: "Connect your wallet to create a group.",
      tombol: "Create group",
      tombolSambung: "Connect wallet and create group",
      tanpaUang: "Creating a group doesn't move any money. Money is only deposited when members join.",
    },
    detail: {
      menungguAnggota: "Waiting for members",
      sudahGabung: (a, b) => `${a} of ${b} people have joined. The arisan starts once the group is full.`,
      selesai: "Arisan finished",
      selesaiSub: "Every member has had a turn. Withdraw your remaining money any time.",
      waktunyaKocok: "Time to draw",
      bukaHabis: (w) => `Time to open envelopes ended ${w}.`,
      tinggal: (d) => `${hurufBesar(d)} left`,
      sampai: (setor, w) => `${setor ? "to contribute" : "to open envelopes"}, until ${w}`,
      jaminan: "Collateral",
      ditahan: "Held funds",
      utang: "Debt to other members",
      piutang: "Owed to you by other members",
      uangku: "My money in this group",
      potongan: "Contributions taken automatically",
      antreSejak: (n) => `You have been in the queue since round ${n}.`,
      antreSejakLanjut: " You still get a turn, last. Missed contributions are taken from your payout.",
      selamat: "Congratulations, you got the turn in ",
      selamatPutaran: (n) => `round ${n}!`,
      pemenang: "Winner of ",
      pemenangPutaran: (n) => `round ${n}`,
      ditahanDipakai: "Held funds are used if you don't contribute in a later round. The rest goes back to your wallet when the arisan is over.",
      diundiCadangan: (lemah) => `This round was drawn with the fallback method because nobody opened an envelope. ${lemah}`,
      namaGrup: "Group name",
      namaGrupHp: "Group name on this phone",
      belumDiberiNama: (id) => `No name yet (group ${id})`,
      ubah: "Change",
      beriNama: "Add name",
      tidakAda: (id) => `Group number ${id} doesn't exist. Check the number again.`,
      memuat: "Loading group data from the network...",
      judulGrup: (id) => `Arisan group ${id}`,
      ajak: (nama, id, url) => `Join a Kocok arisan ${nama ? `"${nama}" ` : ""}(group ${id}): ${url}`,
      subBelumMulai: (id) => `Group ${id}, not started`,
      subSelesai: (id) => `Group ${id}, finished`,
      subPutaran: (id, n, dari) => `Group ${id}, round ${n} of ${dari}`,
      ambilTokenUji: "Get test tokens",
      tungguAnggota: (n) => `You have joined. Waiting for ${n} more ${n === 1 ? "person" : "people"}.`,
      ajakAnggota: "Invite members",
      kirimUndangan: (n) => `Send the invite link. The arisan starts once ${n} people have joined.`,
      sambungPetunjuk: "If you are a member of this group, connect your wallet to contribute and open envelopes.",
      tidakPerlu: "There is nothing you need to do now.",
      bukanAnggota: "This wallet is not a member of this group.",
      anggota: (a, b) => `Members (${a} of ${b})`,
      sudahAdaBuka: "Someone has opened an envelope, so the draw uses the opened envelopes. Members who already had a turn, are in the queue, or didn't contribute are not in it.",
      giliranKeluar: "Turns so far",
      giliranPutaran: (n, nama) => `Round ${n}: ${nama}`,
      caraCadangan: "fallback method",
      lewatAntrean: "through the queue",
      aturan: "Rules of this group",
      setoran: "Contribution per round",
      jaminanMinimal: "Minimum collateral",
      waktuSetor: "Time to contribute",
      waktuBuka: "Time to open envelopes",
      upah: "Draw fee",
      jaminanPemenang: "Collateral for winners",
      penuh: "Full (100%)",
      kontrakResmi: "Official contract: ",
      ajakSub: "Send this link on WhatsApp. Members can view the group without connecting a wallet.",
      disalin: "Link copied",
    },
    tautkan: {
      judul: "Reminders on Telegram",
      caranya: "How it works",
      langkah1: (adaDompet) =>
        `1. ${adaDompet ? "Tap Open bot" : "Tap Connect wallet, then Open bot"}, then tap Start in Telegram. Your wallet address is filled in for you.`,
      langkah2: "2. Copy the bot's whole reply, then paste it below.",
      langkah3: "3. Tap the button, then approve in your wallet. This signature doesn't move any money.",
      bahasaBot: "The bot replies in Indonesian.",
      bukaBot: "Open bot",
      sambungDulu: "Connect your wallet first so your address is filled in at the bot.",
      atauKirim: "Or send ",
      perintah: "/tautkan your-wallet-address",
      ke: " yourself to ",
      pesanBot: "Message from the bot",
      belumLengkap: "! The message isn't complete. Copy the whole message, including its first line.",
      berlaku: (w) => `This message is valid until ${w}.`,
      tandaTangani: "Sign the message",
      sesudahTertaut: "Once linked, the bot reminds you to contribute and open envelopes.",
      hampir: "Almost done",
      kirimTeks: "Send the text below to @kocok_arisan_bot.",
      sudahDisalin: "Copied",
      salinTeks: "Copy text",
      laluBuka: "Then open ",
      danTempel: " and paste it.",
    },
    tokenUji: {
      judul: "Test tokens",
      hanyaTestnet: "Test tokens only exist on testnet.",
      sub: (label) => `${label}, worth nothing`,
      judulBesar: "Test tokens, worth nothing",
      penjelasan: "MockQUSDC is only for trying Kocok on testnet. It can't be sold or exchanged for money.",
      ambil: (j) => `Get ${j}`,
      biaya: "The transaction fee is paid with testnet QIE from the faucet.",
      saldo: "Your wallet balance",
      tokenUji: (s) => `${s} (test token)`,
      qieBiaya: "QIE for fees",
      butuhQie: "Need QIE for fees?",
      faucetAwal: "Get free testnet QIE at the ",
      faucet: "QIE faucet",
    },
  },
};
