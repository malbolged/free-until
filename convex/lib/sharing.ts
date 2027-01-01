type Job = { slug: string; title: string; tools: { slug: string; name: string }[] };

const safe = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

/** Where a shared link points. Apps that show a preview read this page, and people pass through. */
export const shareLink = (path: string) => `/share${path}.html`;

/**
 * Our host answers every address with the same page, so a link to one job would get the preview of
 * the whole site. These small pages carry the right title and picture, then send people on. They
 * never name a stamp, because a preview stays around long after a stamp has changed.
 */
export function sharePages(catalog: readonly Job[], site: string) {
  const page = (path: string, title: string, picture: string) => ({
    fileName: shareLink(path).slice(1),
    source: `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>${safe(title)}</title>
    <link rel="canonical" href="${site}${path}" />
    <meta property="og:title" content="${safe(title)}" />
    <meta property="og:description" content="A robot tried the whole job and printed a receipt." />
    <meta property="og:image" content="${site}/share/${picture}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta http-equiv="refresh" content="0; url=${path}" />
  </head>
  <body><a href="${path}">See the receipt</a></body>
</html>
`,
  });
  return catalog.flatMap(({ slug, title, tools }) => [
    page(`/job/${slug}`, `${title}, for free?`, `${slug}.png`),
    ...tools.map((tool) =>
      page(`/tool/${tool.slug}`, `Is ${tool.name} really free?`, `tool/${tool.slug}.jpg`),
    ),
  ]);
}
