import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  // Relative base so the same build works on GitHub Pages (/repo/) and Cloudflare Pages (/).
  base: "./",
  plugins: [react(), tailwindcss()],
});
