import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/** One id per build: baked into the app and written to /version.json, so an open page can see a newer release. */
const BUILD_ID = process.env.GITHUB_SHA?.slice(0, 12) || String(Date.now());

const versionFile = (): Plugin => ({
  name: "vizora-version-file",
  apply: "build",
  generateBundle() {
    this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ id: BUILD_ID }) });
  }
});

export default defineConfig({
  base: process.env.VITE_BASE_PATH || (process.env.GITHUB_ACTIONS ? "/card-tj2/" : "/"),
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID) },
  plugins: [react(), tailwindcss(), versionFile()],
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 700
  }
});
