import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The page is served by the local server in production (npm start).
// In development Vite serves the page and forwards /api/ to the server (not "/api", which would also catch the page's own api.ts).
export default defineConfig({
  root: "app",
  plugins: [react()],
  build: { outDir: "../dist", emptyOutDir: true },
  server: {
    port: 5173,
    strictPort: true,
    host: "127.0.0.1",
    proxy: { "/api/": { target: "http://127.0.0.1:4321", changeOrigin: false } },
  },
});
