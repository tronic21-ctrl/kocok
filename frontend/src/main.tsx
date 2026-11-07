import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { JARINGAN } from "./config.ts";

// Kerangka awal. Layar sungguhan dibangun setelah Riko memilih arah desain.
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <p>Kocok, {JARINGAN.label}</p>
  </StrictMode>,
);
