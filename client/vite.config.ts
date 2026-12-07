import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const laravel = process.env.VITE_BACKEND_URL;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: laravel,
        changeOrigin: true,
      },
      "/sanctum": {
        target: laravel,
        changeOrigin: true,
      },
    },
  },
});
