import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { fixtures } from "./fixtures-space";
const __dirname = dirname(fileURLToPath(import.meta.url));
export default defineConfig({
  cacheDir: "/tmp/vite-space-cache",
  plugins: [react(), fixtures()],
  resolve: { alias: { "@": resolve(__dirname, "./src") } },
  server: { host: "127.0.0.1", port: 4525, strictPort: true },
});
