import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";

const __dirname = dirname(fileURLToPath(import.meta.url));

export default {
  plugins: [react()],
  resolve: {
    alias: {
      "@": resolve(__dirname, "./src"),
    },
  },
  server: {
    host: "localhost",
    port: 3847,
    strictPort: true,
    hmr: {
      host: "localhost",
      port: 3847,
    },
    proxy: {
      "/api": {
        target: "http://localhost:7823",
        changeOrigin: true,
      },
    },
  },
};
