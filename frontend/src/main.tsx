import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { JARINGAN } from "./config.ts";
import { aturSimbolToken } from "./logika/format.ts";
import { App } from "./ui/App.tsx";
import "./ui/styles.css";

// di testnet dan anvil token selalu disebut MockQUSDC, termasuk di pesan langkah dan pesan galat
aturSimbolToken(JARINGAN.simbolToken);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
