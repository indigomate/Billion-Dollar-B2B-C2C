import type { FaqItem } from "./json-ld";

export interface ArticleMeta {
  slug: string;
  title: string;
  description: string;
  h1: string;
  datePublished: string;
  keywordIds: number[];
  relatedPlaybookSlugs: string[];
  relatedArticleSlugs: string[];
  faqs: FaqItem[];
}

export const ARTICLES: ArticleMeta[] = [
  {
    slug: "how-to-get-a-job-with-no-experience",
    title: "How to get a job with no experience | HIDI career-changer blueprints",
    description:
      "How to get a job with no experience using verified placement blueprints: proof-of-work, referrals, and interview stories from HIDI earners who switched careers.",
    h1: "How to get a job with no experience (without faking a career)",
    datePublished: "2026-09-01",
    keywordIds: [8],
    relatedPlaybookSlugs: [
      "junior-software-engineer-poland",
      "data-analyst-meta",
      "registered-nurse-canada",
    ],
    relatedArticleSlugs: ["career-change-resume-tips", "how-to-get-a-job-referral-without-connections"],
    faqs: [
      {
        q: "Can I get hired with no experience in 2026?",
        a: "Yes, if you replace “no experience” with proof of work: projects, clinical hours, internships, or a transferred skill. HIDI earners who converted led with evidence, not apologies.",
      },
      {
        q: "Should I use a career-changer blueprint or a generic resume template?",
        a: "Generic templates compete with millions of pages. A corridor-specific blueprint shows the exact structure that already passed a recruiter at your target company type.",
      },
    ],
  },
  {
    slug: "career-change-resume-tips",
    title: "Career change resume tips from people who already got hired | HIDI",
    description:
      "Career change resume tips: how HIDI earners rewrote CVs when switching roles, industries, or countries — without looking unfocused to ATS and hiring managers.",
    h1: "Career change resume tips from people who already got hired",
    datePublished: "2026-09-01",
    keywordIds: [10, 32],
    relatedPlaybookSlugs: [
      "accountant-deloitte-uk",
      "product-manager-stripe",
      "data-analyst-meta",
    ],
    relatedArticleSlugs: ["how-to-get-a-job-with-no-experience", "how-to-stand-out-in-a-job-application"],
    faqs: [
      {
        q: "What is the biggest career-change resume mistake?",
        a: "Leading with a chronology of unrelated jobs. Earners who converted led with a target-role summary, transferable metrics, and a skills block mapped to the job description.",
      },
      {
        q: "Do I need a career change to {role} resume example?",
        a: "A real example from someone who got hired in that role beats a blank template. HIDI playbooks are those examples, anonymized.",
      },
    ],
  },
  {
    slug: "how-to-get-a-job-referral-without-connections",
    title: "How to get a job referral without connections | HIDI",
    description:
      "How to get a job referral without connections: outreach scripts, corridor communities, and peer marketplaces HIDI earners used when they had no alumni network.",
    h1: "How to get a job referral without connections",
    datePublished: "2026-09-01",
    keywordIds: [14],
    relatedPlaybookSlugs: [
      "software-engineer-amazon",
      "registered-nurse-nhs-uk",
      "backend-engineer-germany",
    ],
    relatedArticleSlugs: ["insider-interview-tips-from-employees", "how-to-stand-out-in-a-job-application"],
    faqs: [
      {
        q: "Do cold LinkedIn messages still get referrals?",
        a: "Rarely if they ask for a referral in sentence one. Earners who converted asked for 15 minutes on a specific loop question first, then earned the referral.",
      },
      {
        q: "Is a career mentor marketplace a substitute for a personal network?",
        a: "It is a structured substitute: you pay for time with someone who already works at the company type you want, instead of hoping a stranger replies.",
      },
    ],
  },
  {
    slug: "insider-interview-tips-from-employees",
    title: "Insider interview tips from employees who already got hired | HIDI",
    description:
      "Insider interview tips from employees: what HIDI earners wish they had known before recruiter screens, onsite loops, and hiring committees.",
    h1: "Insider interview tips from employees (not generic blog lists)",
    datePublished: "2026-09-01",
    keywordIds: [15],
    relatedPlaybookSlugs: [
      "software-engineer-google",
      "product-manager-stripe",
      "financial-analyst-uae",
    ],
    relatedArticleSlugs: ["real-interview-questions-asked-at-companies", "mock-interview-practice-online"],
    faqs: [
      {
        q: "How are insider tips different from Glassdoor lists?",
        a: "Glassdoor is crowdsourced and often stale. HIDI earners are identity-checked and describe the loop they personally passed, including what the hiring manager cared about that week.",
      },
      {
        q: "Should I memorize answers?",
        a: "No. Earners who sounded scripted failed behavioral rounds. Use a story bank, then answer the question that was asked.",
      },
    ],
  },
  {
    slug: "real-interview-questions-asked-at-companies",
    title: "Real interview questions asked at Amazon, Google, NHS, Stripe | HIDI",
    description:
      "Real interview questions asked at target companies — question types HIDI earners reported, mapped to public blueprint pages. Not a leaked confidential bank.",
    h1: "Real interview questions asked at companies HIDI earners joined",
    datePublished: "2026-09-01",
    keywordIds: [17, 26, 28],
    relatedPlaybookSlugs: [
      "software-engineer-amazon",
      "software-engineer-google",
      "product-manager-stripe",
      "registered-nurse-nhs-uk",
    ],
    relatedArticleSlugs: ["insider-interview-tips-from-employees", "industry-interview-questions"],
    faqs: [
      {
        q: "Are these the exact questions I will be asked?",
        a: "No employer publishes a guaranteed list. We document question *families* (LP stories, SQL screens, values-based nursing) that earners saw repeatedly.",
      },
      {
        q: "Where do I find {role} interview questions for a specific company?",
        a: "Open the matching HIDI blueprint page. Each one is built for that role + company (or corridor) long-tail query.",
      },
    ],
  },
  {
    slug: "how-to-stand-out-in-a-job-application",
    title: "How to stand out in a job application | HIDI",
    description:
      "How to stand out in a job application when ATS, referrals, and hiring managers all see hundreds of similar CVs — tactics from HIDI earners who converted.",
    h1: "How to stand out in a job application",
    datePublished: "2026-09-01",
    keywordIds: [25],
    relatedPlaybookSlugs: [
      "software-engineer-amazon",
      "accountant-deloitte-uk",
      "financial-analyst-uae",
    ],
    relatedArticleSlugs: ["career-change-resume-tips", "how-to-get-a-job-referral-without-connections"],
    faqs: [
      {
        q: "Does a pretty resume template help me stand out?",
        a: "Usually it hurts ATS parsing. Earners who converted used a boring, keyword-aligned layout and stood out in the first 10 minutes of the interview instead.",
      },
      {
        q: "Should I copy a resume that got someone hired?",
        a: "Copy the *structure and keyword density*, never the facts. HIDI blueprints are anonymized patterns, not identity theft kits.",
      },
    ],
  },
  {
    slug: "mock-interview-practice-online",
    title: "Mock interview practice online with real employees | HIDI",
    description:
      "Mock interview practice online — why HIDI pairs you with real employees instead of AI-only drills, and how to run a 1-on-1 interview simulation that transfers.",
    h1: "Mock interview practice online with people who already hold the job",
    datePublished: "2026-09-01",
    keywordIds: [11, 12, 23],
    relatedPlaybookSlugs: [
      "software-engineer-amazon",
      "product-manager-stripe",
      "registered-nurse-nhs-uk",
    ],
    relatedArticleSlugs: ["insider-interview-tips-from-employees", "real-interview-questions-asked-at-companies"],
    faqs: [
      {
        q: "Is AI mock interview practice enough?",
        a: "It is useful for rusty answers. It cannot tell you that this team’s hiring manager hates hypotheticals, which is what a current employee will flag in 20 minutes.",
      },
      {
        q: "Can I do interview simulation practice free?",
        a: "Peer swaps exist. HIDI’s public articles and blueprint teasers are free; booked 1-on-1s with verified earners are paid and escrowed.",
      },
    ],
  },
  {
    slug: "industry-interview-questions",
    title: "Tech, healthcare, and finance interview questions | HIDI",
    description:
      "Industry interview questions for tech, healthcare, and finance corridors HIDI supports — plus links to company-specific blueprint pages.",
    h1: "Industry interview questions: tech, healthcare, and finance",
    datePublished: "2026-09-01",
    keywordIds: [33],
    relatedPlaybookSlugs: [
      "software-engineer-google",
      "registered-nurse-nhs-uk",
      "accountant-deloitte-uk",
    ],
    relatedArticleSlugs: ["real-interview-questions-asked-at-companies", "mock-interview-practice-online"],
    faqs: [
      {
        q: "Are industry interview questions the same as company questions?",
        a: "Industry patterns repeat (SQL screens, values-based nursing, case interviews). Company pages add the loop order and cultural tells.",
      },
      {
        q: "Which HIDI track should I follow?",
        a: "Match the corridor: Tech & Engineering, Healthcare, or Finance & Business. Then open a company or country playbook in that track.",
      },
    ],
  },
];

export function getArticle(slug: string): ArticleMeta | undefined {
  return ARTICLES.find((item) => item.slug === slug);
}
