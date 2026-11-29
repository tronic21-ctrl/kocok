// English landing dictionary. Same keys as landing-id.ts (type KamusLanding). Plain English, short sentences, no em
// dash. Glossary in docs/desain/desain-kocok.md. Network wording lives in `jaringan`, with a testnet and a mainnet
// version picked from VITE_JARINGAN at build time.
import type { KamusLanding } from "./landing-id.ts";

export const landingEn: KamusLanding = {
  pilihBahasa: "Language",
  navigasiLabel: "Main",
  navigasi: { cara: "How it works", bukti: "Proof", risiko: "Risks", tanya: "Questions" },
  tombolAplikasi: "Open the app",
  lihatCara: "See how it works",

  jaringan: {
    testnet: {
      tanyaKripto: "Do I need to understand crypto?",
      jawabKripto:
        "You need a digital wallet and some QUSDC. During the trial on testnet, you can get free MockQUSDC test tokens in the app. After that it works like a normal arisan: join, contribute, open your envelope, withdraw.",
      // followed by the link to the mainnet site (SITUS_MAINNET in src/landing/isi.ts)
      kakiCatatan: "This site runs on QIE testnet with test tokens. The mainnet version with real QUSDC is live at",
    },
    mainnet: {
      tanyaKripto: "Do I need to understand crypto?",
      jawabKripto:
        "You need a digital wallet, some QUSDC for contributions and collateral, and a little QIE for transaction fees. After that it works like a normal arisan: join, contribute, open your envelope, withdraw.",
      kakiCatatan: "Running on QIE Mainnet with real QUSDC. Start with small amounts.",
    },
  },

  hero: {
    judulAwal: "The arisan where",
    // digaris bawahi: tanpa huruf berekor ke bawah (g, j, p, q, y), sama dengan aturan versi Indonesia
    judulSorot: "no one can",
    judulAkhir: "run off with the money",
    lead: "An arisan is a rotating savings group. With Kocok, contributions and collateral are held by a smart contract, not by the organizer. Everyone draws together. Reminders come through Telegram.",
    tiket: ["Draw together", "Collateral in the contract", "Not with the organizer"],
    petunjuk: "Tap the cup",
  },

  masalah: {
    judul: "Arisan scams always start with trust",
    lead: "An arisan works because people know each other. The problem is that one person usually holds all the money, and the records are in a notebook or a group chat.",
    kartu: [
      { judul: "The treasurer disappears", teks: "All the money is in one person's hands. If that person leaves, everything is gone." },
      { judul: "Early winners stop contributing", teks: "They get their turn, then stop paying. The members still waiting carry the loss." },
      { judul: "A draw nobody trusts", teks: "Nobody can prove the draw was fair, so the people who lose easily get suspicious." },
    ],
  },

  cara: {
    label: "How it works",
    judul: "Just like a normal arisan, without a treasurer",
    langkah: [
      { judul: "Join and deposit collateral", teks: "Each member deposits collateral with the contract when joining. It covers your contribution if you forget a round." },
      { judul: "Contribute and seal an envelope", teks: "Each round you contribute and seal an envelope with a secret number for the draw." },
      { judul: "Open envelopes, draw together", teks: "The numbers from all opened envelopes are combined into the result. Before the envelopes are opened, nobody knows the result, not even the organizer." },
      { judul: "Collect your payout", teks: "The winner withdraws the money themselves. Part of it is held to secure later contributions, and comes back when the arisan is over." },
    ],
  },

  momen: {
    label: "Draw time",
    judul: "Drawn together, not drawn by the organizer",
    lead: "Every opened envelope takes part in the draw. The result is recorded in the contract, so anyone can check who opened an envelope and who won.",
    tombol: "Draw again",
    spanduk: "Your turn!",
    spandukKecil: "Round 1, group 3",
  },

  bukti: {
    label: "Tested",
    judul: "One member disappeared. The honest ones lost nothing because of it.",
    labelUji: "QIE testnet, 11-12 November 2026, MockQUSDC test tokens",
    lead: (anggota, setoran) =>
      `${anggota === 3 ? "Three" : anggota} members, a contribution of ${setoran} per round. One member never contributed and never came back.`,
    kolom: ["Member", "What happened", "Final difference"],
    anggotaLabel: (huruf) => `Member ${huruf}`,
    anggota: {
      A: { kejadian: "Never contributed", rincian: "Collateral used up, moved to the end of the queue, debt and penalty taken from their payout" },
      B: { kejadian: "Always contributed", rincian: "Only paid the draw fee in their own round" },
      C: { kejadian: "Always contributed and covered for A", rincian: "Got back what A owed, plus all the penalties" },
    },
    jumlahSelisih: (selisih, keeper) =>
      `sum of all differences: ${selisih.join(", ")}, and a draw fee of ${keeper} for the keeper. No money was lost or created.`,
    sisaKontrak: "left in the contract after everyone withdrew",
    upahKeeper: "draw fee for the keeper who tapped Draw, taken from each round's payout",
    catatan: "Not real money. The numbers come from each wallet's token balance on testnet before and after the test, after all members withdrew.",
    saldo: (awal, akhir) => `Wallet balance ${awal} to ${akhir}`,
  },

  risiko: {
    label: "Honestly",
    judul: "What we can't guarantee yet",
    lead: "Kocok protects you from a treasurer who runs off and members who stop contributing. Some things are still out of reach.",
    kartu: [
      {
        judul: "Fallback draw",
        teks: "If nobody opens an envelope, the draw uses a fallback method whose result can be known or arranged before the draw. One opened envelope is enough to avoid the fallback method.",
      },
      {
        judul: "The last envelope opener",
        teks: "The member who opens their envelope last can choose which other person wins, but can't make themselves win or take money. Everyone can see who held back their envelope.",
      },
      {
        judul: "Two wallets, one person",
        teks: "The contract can't tell if two wallets belong to the same person. Someone with two wallets in one group can steer the draw toward one of them, so invite people you know.",
      },
      {
        judul: "The QUSDC token",
        teks: "Contributions use the QUSDC token. We checked the QUSDC contract directly on chain: it is managed by one ordinary wallet, and that wallet can allow tokens to be burned from any address, including the balance in the Kocok contract. That is why we start on mainnet with small amounts.",
      },
    ],
  },

  tanya: {
    label: "Questions",
    judul: "Common questions",
    tidakSetor: "What if a member can't contribute?",
    tidakSetorAwal: "Their contribution is taken from their collateral, so the round still goes ahead.",
    lain: [
      { tanya: "Who holds the money?", jawab: "A smart contract on the QIE blockchain, not the organizer or any other person. Every member withdraws their own money to their own wallet." },
      {
        tanya: "Can a winner run off after their turn?",
        jawab: "Part of the winner's money is held to cover the contributions they still owe. With 100% collateral, nobody can take other people's money. The rest goes back to them when the arisan is over.",
      },
      {
        tanya: "How much does it cost?",
        jawab: "The draw fee is at most 2% of the money collected each round, set by the organizer when creating the group. It goes to whoever taps Draw, usually the Kocok bot.",
      },
    ],
  },

  ajakan: {
    judul: "Start an arisan that doesn't depend on one person",
    teks: "Create a group, send the link to members on WhatsApp, and the arisan starts once the group is full.",
  },

  kaki: {
    teks: "On-chain arisan on the QIE network. Built for QIE Hackathon 3.0.",
    tautan: { cara: "How it works", bukti: "Proof", risiko: "Risks", kode: "Source code" },
  },
};
