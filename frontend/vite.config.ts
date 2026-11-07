import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Hasil build berupa file statis dengan routing hash, jadi base relatif supaya jalan di host mana pun.
export default defineConfig({
  base: "./",
  plugins: [react()],
  server: { host: "127.0.0.1", port: 5173 },
});
