import fs from "fs";
import { injectSeoHtml } from "../src/seo/inject-html";
import { resolveSeoForPath } from "../src/seo/catalog";

const html = fs.readFileSync("index.html", "utf8");
const out = injectSeoHtml(html, resolveSeoForPath("/blueprints"));
const title = out.match(/<title>([^<]+)<\/title>/i)?.[1];
const canonical = out.match(/rel="canonical"[^>]*href="([^"]+)"/i)?.[1];
console.log(JSON.stringify({ title, canonical, jsonld: out.includes("hidi-jsonld") }));
if (!title?.includes("Verified CV blueprints") || canonical !== "https://hidijobs.com/blueprints") {
  process.exit(1);
}
