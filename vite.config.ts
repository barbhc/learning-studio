import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { loadContent, packContent, servedContent } from "./server/content.ts";

/**
 * The phone build bundles the content: every topic is loaded and checked here, once, exactly as
 * the Mac server does at start, and a lesson that fails the check is held back.
 */
function phoneContent(): Plugin {
  const id = "virtual:phone-content";
  return {
    name: "phone-content",
    resolveId: (s) => (s === id ? `\0${id}` : undefined),
    load(s) {
      if (s !== `\0${id}`) return;
      const { content, problems } = servedContent(loadContent());
      for (const p of problems) this.warn(`content check: ${p}`);
      return `export default ${JSON.stringify(packContent(content))};`;
    },
  };
}

// npm start: the page is served by the local server on the Mac.
// npm run dev: Vite serves the page and forwards /api/ to the server (not "/api", which would also catch the page's own api.ts).
// npm run build:phone: the iPhone app's page, with the routes and content inside (app/phone/).
export default defineConfig(({ mode }) => ({
  root: "app",
  plugins: [react(), ...(mode === "phone" ? [phoneContent()] : [])],
  ...(mode === "phone" ? { resolve: { alias: { "@anthropic-ai/claude-agent-sdk": new URL("./app/phone/no-agent-sdk.ts", import.meta.url).pathname } } } : {}),
  build: { outDir: mode === "phone" ? "../dist-phone" : "../dist", emptyOutDir: true },
  server: {
    port: 5173,
    strictPort: true,
    host: "127.0.0.1",
    proxy: { "/api/": { target: "http://127.0.0.1:4321", changeOrigin: false } },
  },
}));
