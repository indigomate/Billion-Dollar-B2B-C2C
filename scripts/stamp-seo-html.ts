import fs from "fs";
import path from "path";
import { CATALOG, noindexEntry, sitemapEntries, type CatalogEntry } from "../src/seo/catalog";
import { injectSeoHtml, buildSitemapXml } from "../src/seo/inject-html";
import { PRIVATE_PATH_PREFIXES } from "../src/seo/origin";

const distDir = path.resolve(process.cwd(), "dist");
const indexPath = path.join(distDir, "index.html");

if (!fs.existsSync(indexPath)) {
  console.error("[seo-stamp] dist/index.html missing — run vite build first");
  process.exit(1);
}

const template = fs.readFileSync(indexPath, "utf-8");
const lastmod = new Date().toISOString().split("T")[0];

function writeEntry(entry: CatalogEntry) {
  const stamped = injectSeoHtml(template, entry);
  if (entry.path === "/") {
    fs.writeFileSync(indexPath, stamped);
    return;
  }
  const outDir = path.join(distDir, entry.path.replace(/^\//, ""));
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "index.html"), stamped);
}

for (const entry of CATALOG) {
  writeEntry(entry);
}

for (const prefix of PRIVATE_PATH_PREFIXES) {
  writeEntry(noindexEntry(prefix));
}

fs.writeFileSync(path.join(distDir, "sitemap.xml"), buildSitemapXml(sitemapEntries(), lastmod));

console.log(
  `[seo-stamp] wrote ${CATALOG.length} public HTML shells + ${PRIVATE_PATH_PREFIXES.length} noindex shells + sitemap.xml`
);
