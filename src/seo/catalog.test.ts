import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { CATALOG, keywordTargetPath, resolveSeoForPath, sitemapEntries } from "./catalog";
import { HIGH_PRIORITY_KEYWORD_IDS } from "./keywords";
import { buildSitemapXml, injectSeoHtml } from "./inject-html";
import { NOINDEX_ROBOTS } from "./origin";

const HOMEPAGE_HTML = `<!doctype html>
<html><head>
<title>HIDI | Copy the people who already got hired</title>
<meta name="description" content="Homepage default" />
<meta name="robots" content="index, follow" />
<link rel="canonical" href="https://hidijobs.com/" />
<meta property="og:title" content="HIDI | Copy the people who already got hired" />
<meta property="og:description" content="Homepage default" />
<script type="application/ld+json">{"@type":"WebSite"}</script>
</head><body></body></html>`;

describe("SEO catalog", () => {
  it("has unique paths", () => {
    const paths = CATALOG.map((entry) => entry.path);
    assert.equal(paths.length, new Set(paths).size);
  });

  it("maps every High and Very High keyword to a public URL", () => {
    const missing = HIGH_PRIORITY_KEYWORD_IDS.filter((id) => !keywordTargetPath(id));
    assert.deepEqual(missing, []);
  });

  it("stamps legal section roots so hard refresh does not 404", () => {
    for (const path of ["/privacy", "/terms", "/support", "/security"]) {
      const entry = CATALOG.find((item) => item.path === path);
      assert.ok(entry, `missing catalog entry for ${path}`);
      assert.equal(resolveSeoForPath(path).robots.includes("noindex"), false);
    }
  });

  it("indexes corridor visa guides", () => {
    const hub = CATALOG.find((item) => item.path === "/guides");
    const ng = CATALOG.find((item) => item.path === "/guides/nigeria-united-kingdom-healthcare");
    assert.ok(hub);
    assert.ok(ng);
    assert.equal(resolveSeoForPath("/guides").robots.includes("noindex"), false);
  });

  it("keeps login and dashboard out of the indexable catalog", () => {
    const blocked = CATALOG.filter(
      (entry) =>
        entry.path.startsWith("/login") ||
        entry.path.startsWith("/dashboard") ||
        entry.path.startsWith("/signup")
    );
    assert.equal(blocked.length, 0);
  });

  it("noindexes auth and unknown routes", () => {
    assert.equal(resolveSeoForPath("/login").robots, NOINDEX_ROBOTS);
    assert.equal(resolveSeoForPath("/confirm-email").robots, NOINDEX_ROBOTS);
    assert.equal(resolveSeoForPath("/dashboard/marketplace").robots, NOINDEX_ROBOTS);
    assert.equal(resolveSeoForPath("/not-a-real-page").robots, NOINDEX_ROBOTS);
    assert.equal(resolveSeoForPath("/join/ng-gb-healthcare").robots, NOINDEX_ROBOTS);
    assert.match(resolveSeoForPath("/not-a-real-page").title, /Page not found/);
  });

  it("omits login and dashboard from the sitemap", () => {
    const xml = buildSitemapXml(sitemapEntries(), "2026-09-08");
    assert.doesNotMatch(xml, /hidijobs\.com\/login/);
    assert.doesNotMatch(xml, /hidijobs\.com\/dashboard/);
    assert.doesNotMatch(xml, /hidijobs\.com\/signup/);
    assert.match(xml, /hidijobs\.com\/blueprints</);
    assert.match(xml, /hidijobs\.com\/blog</);
    assert.match(xml, /hidijobs\.com\/jobs</);
    assert.match(xml, /hidijobs\.com\/guides</);
    assert.match(xml, /hidijobs\.com\/guides\/nigeria-united-kingdom-healthcare</);
  });
});

describe("injectSeoHtml", () => {
  it("replaces homepage defaults with the catalog title and canonical", () => {
    const entry = CATALOG.find((item) => item.path === "/blueprints");
    assert.ok(entry);
    const html = injectSeoHtml(HOMEPAGE_HTML, entry!);
    assert.match(html, /<title>Verified CV blueprints/);
    assert.match(html, /href="https:\/\/hidijobs.com\/blueprints"/);
    assert.match(html, /id="hidi-jsonld"/);
    assert.doesNotMatch(html, /Homepage default/);
  });

  it("stamps a PNG Open Graph image and twitter:card name tags crawlers can read", () => {
    const shell = readFileSync("index.html", "utf8");
    const html = injectSeoHtml(shell, resolveSeoForPath("/"));
    assert.match(html, /property="og:image" content="https:\/\/hidijobs.com\/og-banner.png"/);
    assert.match(html, /name="twitter:card" content="summary_large_image"/);
    assert.match(html, /name="twitter:image" content="https:\/\/hidijobs.com\/og-banner.png"/);
    assert.match(html, /property="og:image:width" content="1200"/);
    assert.match(html, /property="og:image:height" content="630"/);
    assert.doesNotMatch(html, /og-banner\.svg/);
  });

  it("stamps the real index.html shell for a playbook URL", () => {
    const shell = readFileSync("index.html", "utf8");
    const entry = resolveSeoForPath("/blueprints/software-engineer-amazon");
    const html = injectSeoHtml(shell, entry);
    assert.match(html, /software engineer interview questions at Amazon/i);
    assert.match(html, /href="https:\/\/hidijobs.com\/blueprints\/software-engineer-amazon"/);
    assert.match(html, /id="hidi-jsonld"/);
    assert.equal((html.match(/rel="canonical"/g) || []).length, 1);
    assert.doesNotMatch(html, /rel="canonical" href="https:\/\/hidijobs.com\/"/);
  });

  it("stamps login as noindex on the real index.html shell", () => {
    const shell = readFileSync("index.html", "utf8");
    const html = injectSeoHtml(shell, resolveSeoForPath("/login"));
    assert.match(html, /noindex, nofollow/);
    assert.match(html, /href="https:\/\/hidijobs.com\/login"/);
    assert.doesNotMatch(html, /<title>HIDI \| Copy the people who already got hired<\/title>/);
  });

  it("stamps blog and pricing shells with unique titles", () => {
    const shell = readFileSync("index.html", "utf8");
    const blog = injectSeoHtml(shell, resolveSeoForPath("/blog/career-change-resume-tips"));
    const pricing = injectSeoHtml(shell, resolveSeoForPath("/pricing"));
    assert.match(blog, /<title>Career change resume tips/);
    assert.match(blog, /href="https:\/\/hidijobs.com\/blog\/career-change-resume-tips"/);
    assert.match(pricing, /<title>HIDI Pricing/);
    assert.match(pricing, /href="https:\/\/hidijobs.com\/pricing"/);
  });
});
