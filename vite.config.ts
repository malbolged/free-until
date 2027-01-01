import { readdirSync, readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { CATALOG } from "./convex/lib/catalog";
import { manifest } from "./convex/lib/helper";
import { sharePages } from "./convex/lib/sharing";
import { zip } from "./convex/lib/zip";

const SITE = "https://giant-snake-344.convex.site";

/** Lists every page for search engines, straight from the catalog, so it can't fall behind. */
const sitemap = (): Plugin => ({
  name: "sitemap",
  generateBundle() {
    const paths = [
      "/",
      "/accuracy",
      "/helper",
      ...CATALOG.flatMap(({ slug, tools }) => [
        `/job/${slug}`,
        ...tools.map((tool) => `/tool/${tool.slug}`),
      ]),
    ];
    const urls = paths.map((path) => `  <url><loc>${SITE}${path}</loc></url>`).join("\n");
    this.emitFile({
      type: "asset",
      fileName: "sitemap.xml",
      source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    });
  },
});

/** Small pages that give every job and tool its own preview when a link is posted. */
const shares = (): Plugin => ({
  name: "shares",
  generateBundle() {
    for (const page of sharePages(CATALOG, SITE)) this.emitFile({ type: "asset", ...page });
  },
});

/** Packs the browser helper, so people can download it from our own site. */
const helper = (): Plugin => ({
  name: "helper",
  generateBundle() {
    const files = Object.fromEntries(
      readdirSync("helper").map((name) => [name, readFileSync(`helper/${name}`)]),
    );
    const about = Buffer.from(JSON.stringify(manifest(CATALOG, "1.0.0"), null, 2));
    const source = zip({ "manifest.json": about, ...files });
    this.emitFile({ type: "asset", fileName: "free-until-helper.zip", source });
  },
});

export default defineConfig({ plugins: [react(), sitemap(), shares(), helper()] });
