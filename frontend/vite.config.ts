import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import viteCompression from "vite-plugin-compression";
import { readFileSync } from "node:fs";

// The map's "(i)" credit box shows who built the basemap (MapAttribution.tsx) and needs only the `creator`
// block of basemapSources.json. Importing the JSON there would put all ~107 kB into the map bundle: Vite
// stringifies JSON over 10 kB, so a named import is not tree-shaken. The block is injected at build time instead,
// so /map-sources (SSR and React page) and the map still read one file.
const BASEMAP_CREATOR = JSON.parse(
  readFileSync(new URL("./src/content/basemapSources.json", import.meta.url), "utf8"),
).creator;

export default defineConfig({
  define: { __BASEMAP_CREATOR__: JSON.stringify(BASEMAP_CREATOR) },
  plugins: [
    react(),
    // Pre-compress all text assets at build time — server serves .gz directly
    viteCompression({ algorithm: "gzip", ext: ".gz" }),
    viteCompression({ algorithm: "brotliCompress", ext: ".br" }),
  ],
  // maplibre-gl 6 starts its worker from import.meta.url; pre-bundling moves the
  // module into .vite/deps and the worker URL breaks, so serve it unbundled in dev.
  optimizeDeps: { exclude: ["maplibre-gl"] },
  server: {
    // Mirrors server.js's production proxy (createProxyMiddleware with
    // pathRewrite: { '^/api': '' }) — the backend has no /api routes, only
    // /v1, /v2, /admin, so the /api prefix must be stripped here too.
    // Port is configurable via BACKEND_PORT for a backend running elsewhere;
    // 8765 matches `uvicorn main:app --reload --port 8765` from the README.
    proxy: {
      "/api": {
        target: `http://localhost:${process.env.BACKEND_PORT || 8765}`,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
  build: {
    // maplibre-gl v6 and deck.gl v9 require Safari 15+ (WebGL2 + ES module workers)
    target: ["es2020", "safari15"],
    chunkSizeWarningLimit: 950,
    rollupOptions: {
      output: {
        // Keep model-only geometry/GLTF dependencies out of the default map.
        manualChunks(id) {
          if (/node_modules\/(?:@deck.gl\/mesh-layers|@loaders.gl\/gltf|@luma.gl\/gltf)\//.test(id)) return "object-models";
          if (/node_modules\/@deck.gl\/(core|layers|geo-layers|react)\//.test(id)) return "vendor-deckgl";
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return "vendor-react";
          if (id.includes("node_modules/maplibre-gl/")) return "vendor-maplibre";
          if (id.includes("node_modules/@turf/")) return "vendor-turf";
          if (id.includes("node_modules/zustand/")) return "vendor-zustand";
        },
      },
    },
  },
});
