import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/** The same page, but everything it asks the server is answered by `server.ts`. */
export default defineConfig({
  root: here(".."),
  cacheDir: here("../node_modules/.vite-e2e"),
  plugins: [react()],
  resolve: { alias: { "convex/react": here("server.ts") } },
  server: { port: 5199, strictPort: true },
});
