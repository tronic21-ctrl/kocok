// Titik masuk. Sengaja tidak mengimpor viem, konfigurasi jaringan, atau gaya: semuanya ada di bundel landing atau
// bundel aplikasi yang dimuat oleh Cangkang.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Cangkang } from "./Cangkang.tsx";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Cangkang />
  </StrictMode>,
);
