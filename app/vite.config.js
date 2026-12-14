import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  base: "./",
  plugins: [react(), VitePWA({
    registerType: "autoUpdate",
    manifest: { name: "Nuance — C1–C2 English", short_name: "Nuance", start_url: "./", display: "standalone", background_color: "#f7f8fc", theme_color: "#1f2a44",
      icons: [{ src: "icon.svg", sizes: "any", type: "image/svg+xml" }] },
    workbox: { globPatterns: ["**/*.{js,css,html,woff2,svg}", "data/*.json"], maximumFileSizeToCacheInBytes: 6 * 1024 * 1024 },
  })],
});
