// Routing hash sederhana, supaya file statis jalan di host mana pun: #/aplikasi (beranda), #/grup/<id>, #/buat,
// #/tautkan, #/token-uji. Hash "#/..." lain juga ke beranda. "#/" dan hash tanpa garis miring milik landing (src/rute.ts).
import { useEffect, useState } from "react";
import { Beranda } from "./Beranda.tsx";
import { BuatGrup } from "./BuatGrup.tsx";
import { DetailGrup } from "./DetailGrup.tsx";
import { AppProvider } from "./konteks.tsx";
import { Tautkan } from "./Tautkan.tsx";
import { TokenUji } from "./TokenUji.tsx";

function useHash(): string {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const ubah = () => {
      setHash(location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", ubah);
    return () => window.removeEventListener("hashchange", ubah);
  }, []);
  return hash;
}

function Halaman() {
  const hash = useHash();
  const grup = /^#\/grup\/(\d{1,12})$/.exec(hash);
  if (grup) return <DetailGrup key={grup[1]} id={BigInt(grup[1]!)} />;
  if (hash === "#/buat") return <BuatGrup />;
  if (hash === "#/tautkan") return <Tautkan />;
  if (hash === "#/token-uji") return <TokenUji />;
  return <Beranda />;
}

export function App() {
  return (
    <AppProvider>
      <Halaman />
    </AppProvider>
  );
}
