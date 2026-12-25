import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const { WEB_PORT = "5180", SERVER_PORT = "3001" } = process.env;
const server = `127.0.0.1:${SERVER_PORT}`;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: Number(WEB_PORT),
    strictPort: true,
    proxy: {
      // Keep the original host: the server checks where requests come from.
      "/api": { target: `http://${server}`, changeOrigin: false },
      "/sync": { target: `ws://${server}`, changeOrigin: false, ws: true },
    },
  },
});
