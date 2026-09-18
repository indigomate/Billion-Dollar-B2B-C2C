import type { CatalogEntry } from "./catalog";
import {
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_ALT,
  DEFAULT_OG_IMAGE_HEIGHT,
  DEFAULT_OG_IMAGE_TYPE,
  DEFAULT_OG_IMAGE_WIDTH,
  SITE_NAME,
  absoluteUrl,
} from "./origin";

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function upsertMetaByAttr(
  html: string,
  attr: "name" | "property",
  key: string,
  content: string
): string {
  const re = new RegExp(`<meta\\s+${attr}="${key}"[^>]*>`, "i");
  const tag = `<meta ${attr}="${key}" content="${escapeAttr(content)}" />`;
  if (re.test(html)) return html.replace(re, tag);
  return html.replace(/<\/head>/i, `    ${tag}\n  </head>`);
}

function upsertTitle(html: string, title: string): string {
  const re = /<title>[\s\S]*?<\/title>/i;
  const tag = `<title>${escapeAttr(title)}</title>`;
  if (re.test(html)) return html.replace(re, tag);
  return html.replace(/<\/head>/i, `    ${tag}\n  </head>`);
}

function upsertCanonical(html: string, href: string): string {
  const re = /<link\s+rel="canonical"[^>]*>/i;
  const tag = `<link rel="canonical" href="${escapeAttr(href)}" />`;
  if (re.test(html)) return html.replace(re, tag);
  return html.replace(/<\/head>/i, `    ${tag}\n  </head>`);
}

function upsertJsonLd(html: string, jsonLd: Record<string, unknown>): string {
  const script = `<script type="application/ld+json" id="hidi-jsonld">${JSON.stringify(jsonLd)}</script>`;
  if (/<script\s+type="application\/ld\+json"[\s\S]*?<\/script>/i.test(html)) {
    return html.replace(/<script\s+type="application\/ld\+json"[\s\S]*?<\/script>/i, script);
  }
  return html.replace(/<\/head>/i, `    ${script}\n  </head>`);
}

export function injectSeoHtml(html: string, entry: CatalogEntry): string {
  const canonical = absoluteUrl(entry.path);
  const ogTitle = entry.title;
  const ogDescription = entry.description;
  let next = html;
  next = upsertTitle(next, entry.title);
  next = upsertMetaByAttr(next, "name", "description", entry.description);
  next = upsertMetaByAttr(next, "name", "robots", entry.robots);
  next = upsertCanonical(next, canonical);
  next = upsertMetaByAttr(next, "property", "og:type", entry.ogType);
  next = upsertMetaByAttr(next, "property", "og:url", canonical);
  next = upsertMetaByAttr(next, "property", "og:title", ogTitle);
  next = upsertMetaByAttr(next, "property", "og:description", ogDescription);
  next = upsertMetaByAttr(next, "property", "og:image", DEFAULT_OG_IMAGE);
  next = upsertMetaByAttr(next, "property", "og:image:secure_url", DEFAULT_OG_IMAGE);
  next = upsertMetaByAttr(next, "property", "og:image:type", DEFAULT_OG_IMAGE_TYPE);
  next = upsertMetaByAttr(next, "property", "og:image:width", DEFAULT_OG_IMAGE_WIDTH);
  next = upsertMetaByAttr(next, "property", "og:image:height", DEFAULT_OG_IMAGE_HEIGHT);
  next = upsertMetaByAttr(next, "property", "og:image:alt", DEFAULT_OG_IMAGE_ALT);
  next = upsertMetaByAttr(next, "property", "og:site_name", `${SITE_NAME} Marketplace`);
  next = upsertMetaByAttr(next, "property", "twitter:card", "summary_large_image");
  next = upsertMetaByAttr(next, "name", "twitter:card", "summary_large_image");
  next = upsertMetaByAttr(next, "property", "twitter:url", canonical);
  next = upsertMetaByAttr(next, "name", "twitter:url", canonical);
  next = upsertMetaByAttr(next, "property", "twitter:title", ogTitle);
  next = upsertMetaByAttr(next, "name", "twitter:title", ogTitle);
  next = upsertMetaByAttr(next, "property", "twitter:description", ogDescription);
  next = upsertMetaByAttr(next, "name", "twitter:description", ogDescription);
  next = upsertMetaByAttr(next, "property", "twitter:image", DEFAULT_OG_IMAGE);
  next = upsertMetaByAttr(next, "name", "twitter:image", DEFAULT_OG_IMAGE);
  next = upsertMetaByAttr(next, "property", "twitter:image:alt", DEFAULT_OG_IMAGE_ALT);
  next = upsertMetaByAttr(next, "name", "twitter:image:alt", DEFAULT_OG_IMAGE_ALT);
  next = upsertJsonLd(next, entry.jsonLd);
  return next;
}

export function buildSitemapXml(
  entries: CatalogEntry[],
  lastmod: string,
  baseUrl = "https://hidijobs.com"
): string {
  const origin = baseUrl.replace(/\/$/, "");
  const urls = entries
    .map((entry) => {
      const loc = entry.path === "/" ? `${origin}/` : `${origin}${entry.path}`;
      return `  <url>
    <loc>${loc}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;
}
