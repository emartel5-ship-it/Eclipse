import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        game: resolve(process.cwd(), "index.html"),
        worldMapPreview: resolve(process.cwd(), "world-map-preview.html")
      }
    }
  }
});
