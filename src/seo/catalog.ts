import {
  absoluteUrl,
  canonicalPath,
  DEFAULT_ROBOTS,
  isNoIndexPath,
  NOINDEX_ROBOTS,
  SITE_NAME,
} from "./origin";
import { ARTICLES } from "./articles";
import { HIGH_PRIORITY_KEYWORD_IDS } from "./keywords";
import {
  articleNode,
  breadcrumbNode,
  collectionNode,
  faqPageNode,
  graph,
  organizationNode,
  webPageNode,
  websiteNode,
  type FaqItem,
} from "./json-ld";
import { PLAYBOOKS } from "./playbooks";
import { CORRIDOR_GUIDES } from "../data/corridor-education";
import { educationGuidePath } from "../lib/corridor-education";

export interface CatalogEntry {
  path: string;
  title: string;
  description: string;
  ogType: "website" | "article";
  robots: string;
  changefreq: string;
  priority: string;
  keywordIds: number[];
  h1?: string;
  relatedPaths?: string[];
  jsonLd: Record<string, unknown>;
}

const HOMEPAGE_FAQS: FaqItem[] = [
  {
    q: "What is HIDI?",
    a: "HIDI is a peer-to-peer career mentor marketplace: verified earners sell anonymized CV blueprints and 1-on-1 interview coaching to seekers targeting global roles.",
  },
  {
    q: "How is this different from a resume template site?",
    a: "Templates are generic. HIDI blueprints are placement packets from people who already got hired, scrubbed of personal data, and paired with optional mock interviews.",
  },
  {
    q: "Do you offer 1-on-1 interview coaching?",
    a: "Yes. Seekers book escrowed sessions with earners who currently work in the role or corridor. That is the product wedge — not an AI chatbot pretending to be an employee.",
  },
];

const PRICING_FAQS: FaqItem[] = [
  {
    q: "What does 1-on-1 interview coaching cost?",
    a: "Insider sessions are one-time bookings (listed on the pricing page). Pathway is a monthly subscription for ongoing corridor access. Blueprint unlocks are separate one-time purchases.",
  },
  {
    q: "Is HIDI a career mentor marketplace or a course platform?",
    a: "A marketplace. You buy a specific blueprint or book a specific earner — not a recorded cohort course.",
  },
  {
    q: "Is peer to peer career coaching included?",
    a: "Peer coaching is the core loop: earners who already relocated or got hired coach seekers. Legal partners handle visa filings separately.",
  },
];

const INFO_PAGES: Array<{ path: string; title: string; description: string }> = [
  {
    path: "/privacy",
    title: "Privacy | HIDI",
    description: "How HIDI handles seeker, earner, and blueprint data.",
  },
  {
    path: "/terms",
    title: "Terms | HIDI",
    description: "Marketplace terms for tokens, escrow, and corridor placements.",
  },
  {
    path: "/support",
    title: "Support | HIDI",
    description: "Escrow disputes, matching help, and the HIDI knowledge base.",
  },
  {
    path: "/security",
    title: "Security | HIDI",
    description: "Verified earners, billing security, and anti-fraud checks.",
  },
  {
    path: "/privacy/anonymized-asset-protocol",
    title: "Anonymized Asset Protocol | HIDI",
    description: "How HIDI scrubs PII from expert CV blueprints before listing.",
  },
  {
    path: "/privacy/enterprise-leak-guarantee",
    title: "Enterprise Zero-Leak Guarantee | HIDI",
    description: "Your current employer is never alerted to HIDI profile activity.",
  },
  {
    path: "/privacy/data-retention-limits",
    title: "Data Retention Limits | HIDI",
    description: "Encrypted documents you can delete on request.",
  },
  {
    path: "/terms/token-non-expiration",
    title: "Token Non-Expiration | HIDI",
    description: "Seeker tokens roll over until spent.",
  },
  {
    path: "/terms/escrow-release-rules",
    title: "Escrow Release Rules | HIDI",
    description: "Fees release after milestone completion.",
  },
  {
    path: "/terms/marketplace-take-rate",
    title: "Marketplace Take-Rate | HIDI",
    description: "Clear 15–20% platform split on consultations.",
  },
  {
    path: "/support/escrow-dispute-resolution",
    title: "Escrow Dispute Resolution | HIDI",
    description: "Missed sessions get full refund tickets.",
  },
  {
    path: "/support/guide-match-assistance",
    title: "Guide Match Assistance | HIDI",
    description: "Request a custom corridor outreach.",
  },
  {
    path: "/support/knowledge-base",
    title: "Knowledge Base | HIDI",
    description: "Scheduling, payouts, and product docs.",
  },
  {
    path: "/security/verified-insider-credentials",
    title: "Verified Insider Credentials | HIDI",
    description: "LinkedIn and employment checks for HIDI earners.",
  },
  {
    path: "/security/pci-compliance",
    title: "Secure Ledger Compliance | HIDI",
    description: "PCI-aligned billing and payouts.",
  },
  {
    path: "/security/accomplishment-loop-audit",
    title: "Accomplishment Loop Audit | HIDI",
    description: "Anti-fraud milestone verification.",
  },
];

function playbookPath(slug: string): string {
  return `/blueprints/${slug}`;
}

function articlePath(slug: string): string {
  return `/blog/${slug}`;
}

function staticPage(opts: {
  path: string;
  title: string;
  description: string;
  keywordIds: number[];
  faqs?: FaqItem[];
  changefreq?: string;
  priority?: string;
  extraNodes?: Record<string, unknown>[];
}): CatalogEntry {
  const nodes: Record<string, unknown>[] = [
    organizationNode(),
    websiteNode(),
    webPageNode({
      path: opts.path,
      name: opts.title,
      description: opts.description,
    }),
  ];
  if (opts.faqs?.length) nodes.push(faqPageNode(opts.faqs));
  if (opts.extraNodes) nodes.push(...opts.extraNodes);
  return {
    path: opts.path,
    title: opts.title,
    description: opts.description,
    ogType: "website",
    robots: DEFAULT_ROBOTS,
    changefreq: opts.changefreq || "weekly",
    priority: opts.priority || "0.7",
    keywordIds: opts.keywordIds,
    jsonLd: graph(nodes),
  };
}

const playbookEntries: CatalogEntry[] = PLAYBOOKS.map((playbook) => {
  const path = playbookPath(playbook.slug);
  const relatedPaths = [
    "/blueprints",
    ...playbook.relatedPlaybookSlugs.map(playbookPath),
    ...playbook.relatedBlogSlugs.map(articlePath),
  ];
  return {
    path,
    title: `${playbook.h1} | HIDI`,
    description: playbook.description,
    ogType: "article",
    robots: DEFAULT_ROBOTS,
    changefreq: "monthly",
    priority: "0.8",
    keywordIds: playbook.keywordIds,
    h1: playbook.h1,
    relatedPaths,
    jsonLd: graph([
      organizationNode(),
      websiteNode(),
      articleNode({
        path,
        headline: playbook.h1,
        description: playbook.description,
        datePublished: "2026-09-01",
      }),
      breadcrumbNode([
        { name: "Home", path: "/" },
        { name: "Blueprints", path: "/blueprints" },
        { name: playbook.role, path },
      ]),
      faqPageNode(playbook.faqs),
    ]),
  };
});

const articleEntries: CatalogEntry[] = ARTICLES.map((article) => {
  const path = articlePath(article.slug);
  return {
    path,
    title: article.title,
    description: article.description,
    ogType: "article",
    robots: DEFAULT_ROBOTS,
    changefreq: "monthly",
    priority: "0.75",
    keywordIds: article.keywordIds,
    h1: article.h1,
    relatedPaths: [
      "/blog",
      "/blueprints",
      ...article.relatedArticleSlugs.map(articlePath),
      ...article.relatedPlaybookSlugs.map(playbookPath),
    ],
    jsonLd: graph([
      organizationNode(),
      websiteNode(),
      articleNode({
        path,
        headline: article.h1,
        description: article.description,
        datePublished: article.datePublished,
      }),
      breadcrumbNode([
        { name: "Home", path: "/" },
        { name: "Blog", path: "/blog" },
        { name: article.h1, path },
      ]),
      faqPageNode(article.faqs),
    ]),
  };
});

const blueprintsHub: CatalogEntry = {
  path: "/blueprints",
  title: "Verified CV blueprints and mock interviews with real employees | HIDI",
  description:
    "Copy resume examples that got someone hired. Book a mock interview with real employees. HIDI blueprints are anonymized placement packets — not generic CV templates.",
  ogType: "website",
  robots: DEFAULT_ROBOTS,
  changefreq: "weekly",
  priority: "0.95",
  keywordIds: [11, 12, 13, 16, 21, 23],
  h1: "Verified resume examples that got hired — plus mock interviews with real employees",
  relatedPaths: ["/blog", "/pricing", ...PLAYBOOKS.slice(0, 6).map((p) => playbookPath(p.slug))],
  jsonLd: graph([
    organizationNode(),
    websiteNode(),
    collectionNode({
      path: "/blueprints",
      name: "HIDI placement blueprints",
      description:
        "CV blueprint templates and mock interview practice with employees who already got hired.",
      itemPaths: PLAYBOOKS.map((p) => ({ name: p.h1, path: playbookPath(p.slug) })),
    }),
    breadcrumbNode([
      { name: "Home", path: "/" },
      { name: "Blueprints", path: "/blueprints" },
    ]),
  ]),
};

const blogIndex: CatalogEntry = {
  path: "/blog",
  title: "Career playbooks and insider interview advice | HIDI Blog",
  description:
    "Practical articles on referrals, career-change resumes, mock interviews, and real interview questions — written to support HIDI blueprint pages.",
  ogType: "website",
  robots: DEFAULT_ROBOTS,
  changefreq: "weekly",
  priority: "0.85",
  keywordIds: [8, 10, 14, 15, 17, 25],
  h1: "HIDI journal: insider career advice that maps to real blueprints",
  relatedPaths: ARTICLES.map((a) => articlePath(a.slug)),
  jsonLd: graph([
    organizationNode(),
    websiteNode(),
    collectionNode({
      path: "/blog",
      name: "HIDI Blog",
      description: "Informational guides for seekers using HIDI blueprints.",
      itemPaths: ARTICLES.map((a) => ({ name: a.h1, path: articlePath(a.slug) })),
    }),
    breadcrumbNode([
      { name: "Home", path: "/" },
      { name: "Blog", path: "/blog" },
    ]),
  ]),
};

const jobsHub: CatalogEntry = {
  path: "/jobs",
  title: "Live jobs and HIDI apply kits | HIDI",
  description:
    "Browse live employer listings. Sign in to filter by your qualification, see match scores, and apply with a tailored CV and cover letter.",
  ogType: "website",
  robots: DEFAULT_ROBOTS,
  changefreq: "daily",
  priority: "0.9",
  keywordIds: [18],
  h1: "Open roles, then a HIDI kit to apply",
  relatedPaths: ["/blueprints", "/pricing", "/signup"],
  jsonLd: graph([
    organizationNode(),
    websiteNode(),
    webPageNode({
      path: "/jobs",
      name: "HIDI live jobs",
      description: "Public job listings with HIDI matching and apply tools for signed-in seekers.",
    }),
    breadcrumbNode([
      { name: "Home", path: "/" },
      { name: "Jobs", path: "/jobs" },
    ]),
  ]),
};

function guideKeywordIds(slug: string): number[] {
  switch (slug) {
    case "nigeria-united-kingdom-healthcare":
      return [36, 37, 38, 43, 46];
    case "kenya-germany-software":
      return [39, 40, 45, 47];
    case "ghana-canada-healthcare":
      return [41, 42, 48];
    default: {
      return [];
    }
  }
}

const guidesHub: CatalogEntry = {
  path: "/guides",
  title: "Corridor visa and hiring briefs | HIDI",
  description:
    "How skilled workers get a sponsor, a licence, and a first honest recruiter answer — Nigeria→UK healthcare, Kenya→Germany IT, Ghana→Canada nursing. Not legal advice.",
  ogType: "website",
  robots: DEFAULT_ROBOTS,
  changefreq: "weekly",
  priority: "0.9",
  keywordIds: [44],
  h1: "Visa process and how hiring actually works — by corridor",
  relatedPaths: ["/jobs", "/blueprints", ...CORRIDOR_GUIDES.map((guide) => educationGuidePath(guide.slug))],
  jsonLd: graph([
    organizationNode(),
    websiteNode(),
    collectionNode({
      path: "/guides",
      name: "HIDI corridor briefs",
      description: "Visa process and job-procedure guides keyed to origin, destination, and industry track.",
      itemPaths: CORRIDOR_GUIDES.map((guide) => ({ name: guide.h1, path: educationGuidePath(guide.slug) })),
    }),
    breadcrumbNode([
      { name: "Home", path: "/" },
      { name: "Guides", path: "/guides" },
    ]),
  ]),
};

const guideEntries: CatalogEntry[] = CORRIDOR_GUIDES.map((guide) => {
  const path = educationGuidePath(guide.slug);
  return {
    path,
    title: `${guide.h1} | HIDI`,
    description: guide.description,
    ogType: "article" as const,
    robots: DEFAULT_ROBOTS,
    changefreq: "monthly",
    priority: "0.85",
    keywordIds: guideKeywordIds(guide.slug),
    h1: guide.h1,
    relatedPaths: ["/guides", "/jobs", ...guide.relatedPlaybookSlugs.map((slug) => `/blueprints/${slug}`)],
    jsonLd: graph([
      organizationNode(),
      websiteNode(),
      articleNode({
        path,
        headline: guide.h1,
        description: guide.description,
        datePublished: guide.lastChecked,
      }),
      breadcrumbNode([
        { name: "Home", path: "/" },
        { name: "Guides", path: "/guides" },
        { name: guide.h1, path },
      ]),
      faqPageNode(guide.faqs),
    ]),
  };
});

export const CATALOG: CatalogEntry[] = [
  staticPage({
    path: "/",
    title: "HIDI | Copy the people who already got hired",
    description:
      "The peer-to-peer career mentor marketplace for verified placement blueprints and 1-on-1 interview coaching. Get hired by copying those who succeeded.",
    keywordIds: [18, 22],
    faqs: HOMEPAGE_FAQS,
    changefreq: "daily",
    priority: "1.0",
  }),
  staticPage({
    path: "/pricing",
    title: "HIDI Pricing | 1-on-1 interview coaching and blueprint unlocks",
    description:
      "Career mentor marketplace pricing: one-time blueprint unlocks, 1-on-1 interview coaching sessions, and pathway subscriptions. No hidden enrolments.",
    keywordIds: [18, 19, 22],
    faqs: PRICING_FAQS,
    changefreq: "weekly",
    priority: "0.9",
  }),
  staticPage({
    path: "/for-lawyers",
    title: "Legal Partners Directory | HIDI Immigration Counsel Platform",
    description:
      "Connect with pre-qualified African and diaspora professionals seeking visa filings and legal immigration counsel across UK, Canada, and Germany corridors.",
    keywordIds: [],
    changefreq: "weekly",
    priority: "0.75",
  }),
  blueprintsHub,
  jobsHub,
  guidesHub,
  blogIndex,
  ...playbookEntries,
  ...articleEntries,
  ...guideEntries,
  ...INFO_PAGES.map((page) =>
    staticPage({
      path: page.path,
      title: page.title,
      description: page.description,
      keywordIds: [],
      changefreq: "monthly",
      priority: "0.4",
    })
  ),
];

const catalogByPath = new Map(CATALOG.map((entry) => [entry.path, entry]));

export function getCatalogEntry(pathname: string): CatalogEntry | undefined {
  return catalogByPath.get(canonicalPath(pathname));
}

export function noindexEntry(pathname: string): CatalogEntry {
  const path = canonicalPath(pathname);
  return {
    path,
    title: `${SITE_NAME} | Account`,
    description: "HIDI member area.",
    ogType: "website",
    robots: NOINDEX_ROBOTS,
    changefreq: "yearly",
    priority: "0.1",
    keywordIds: [],
    jsonLd: graph([organizationNode()]),
  };
}

export function resolveSeoForPath(pathname: string): CatalogEntry {
  const path = canonicalPath(pathname);
  const found = getCatalogEntry(path);
  if (found) return found;
  if (isNoIndexPath(path) || path === "*") return noindexEntry(path);
  return {
    ...noindexEntry(path),
    title: "Page not found | HIDI",
    description: "That HIDI page does not exist. Browse verified blueprints or the career journal.",
  };
}

export function sitemapEntries(): CatalogEntry[] {
  return CATALOG.filter((entry) => !entry.robots.includes("noindex"));
}

export function keywordTargetPath(keywordId: number): string | undefined {
  const exact = CATALOG.find(
    (entry) => entry.keywordIds.includes(keywordId) && entry.path !== "/"
  );
  if (exact) return exact.path;
  return CATALOG.find((entry) => entry.keywordIds.includes(keywordId))?.path;
}

export { HIGH_PRIORITY_KEYWORD_IDS };
