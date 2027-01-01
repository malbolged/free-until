type Job = { tools: { startUrl: string }[] };

/**
 * The browser helper's own description. It may only look at the pages we tested, so it can't see
 * where else someone goes. The list comes from the catalog and grows with it.
 */
export function manifest(catalog: readonly Job[], version: string) {
  const pages = catalog.flatMap(({ tools }) => tools.map(({ startUrl }) => `${startUrl}*`));
  const icons = Object.fromEntries([16, 32, 48, 128].map((size) => [size, `icon-${size}.png`]));
  return {
    manifest_version: 3,
    name: "Free Until",
    version,
    description: "Shows whether a free online tool really was free when a robot did the whole job.",
    icons,
    action: { default_title: "Free Until", default_popup: "popup.html", default_icon: icons },
    background: { service_worker: "worker.js", type: "module" },
    content_scripts: [{ matches: [...new Set(pages)].sort(), js: ["page.js"] }],
    permissions: ["storage", "activeTab"],
  };
}
