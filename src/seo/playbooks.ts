import type { FaqItem } from "./json-ld";

export interface PlaybookMeta {
  slug: string;
  role: string;
  company: string;
  country: string;
  industry: string;
  h1: string;
  description: string;
  highlights: string[];
  faqs: FaqItem[];
  relatedBlogSlugs: string[];
  relatedPlaybookSlugs: string[];
  keywordIds: number[];
}

const LONG_TAIL_IDS = [20, 26, 27, 28, 29, 30, 31, 32, 34];

export const PLAYBOOKS: PlaybookMeta[] = [
  {
    slug: "junior-software-engineer-poland",
    role: "Junior Software Engineer",
    company: "Polish product firms",
    country: "Poland",
    industry: "Tech & Engineering",
    h1: "Junior software engineer resume example that got hired in Poland",
    description:
      "Anonymized HIDI placement pattern for junior software engineers targeting Warsaw, Kraków, and Wrocław: CV keywords, interview loops, and work-authorization notes from earners who already got hired.",
    highlights: [
      "ATS keyword map for Greenhouse, Lever, Workday, and eRecruiter in Poland",
      "Junior loop: recruiter screen, live coding, and system-design lite",
      "EU vs non-EU permit timing before the offer letter",
      "PLN junior salary bands and B2B vs UoP trade-offs",
    ],
    faqs: [
      {
        q: "What interview questions do Polish product companies ask junior software engineers?",
        a: "Expect a recruiter screen on stack and visa status, a 45–60 minute live coding round, and a values or team-fit conversation. HIDI playbooks list the exact prompt styles earners reported — not leaked confidential questions.",
      },
      {
        q: "Is this an entry-level software engineer resume example that got hired?",
        a: "Yes. The public page summarizes the structure; the full anonymized CV blueprint unlocks after you join HIDI and purchase the playbook.",
      },
    ],
    relatedBlogSlugs: [
      "how-to-get-a-job-with-no-experience",
      "career-change-resume-tips",
      "industry-interview-questions",
    ],
    relatedPlaybookSlugs: ["software-engineer-amazon", "backend-engineer-germany"],
    keywordIds: LONG_TAIL_IDS,
  },
  {
    slug: "software-engineer-amazon",
    role: "Software Engineer",
    company: "Amazon",
    country: "United States",
    industry: "Tech & Engineering",
    h1: "Software engineer interview questions at Amazon — how HIDI earners got hired",
    description:
      "What to expect in the Amazon software engineer screening interview, behavioral (LP) loop, and a resume example pattern from verified HIDI earners who received offers.",
    highlights: [
      "OA + phone screen: what earners actually practiced the week before",
      "Leadership Principle stories mapped to STAR without sounding scripted",
      "Resume bullets that survived Amazon’s bar-raiser scan",
      "How to talk about sponsorship without stalling the recruiter screen",
    ],
    faqs: [
      {
        q: "What are Amazon software engineer interview questions like?",
        a: "Most loops mix data-structure coding, a system-design or “design a feature” round, and Leadership Principle behavioral questions. Earners report the behavioral round is where otherwise strong candidates fail.",
      },
      {
        q: "How do I get hired at Amazon as a software engineer?",
        a: "HIDI earners who converted treated the LP stories and the OA as equally important, then used a referral from a verified insider rather than cold applying only.",
      },
    ],
    relatedBlogSlugs: [
      "insider-interview-tips-from-employees",
      "real-interview-questions-asked-at-companies",
      "mock-interview-practice-online",
    ],
    relatedPlaybookSlugs: ["software-engineer-google", "product-manager-stripe"],
    keywordIds: LONG_TAIL_IDS,
  },
  {
    slug: "software-engineer-google",
    role: "Software Engineer",
    company: "Google",
    country: "United States",
    industry: "Tech & Engineering",
    h1: "How to get hired at Google as a software engineer — interview process teaser",
    description:
      "Google software engineer interview process, screening interview expectations, and resume signals from anonymized HIDI earners — not a leaked question bank.",
    highlights: [
      "Recruiter screen: projects, level, and location/visa constraints",
      "What “Googleyness” questions actually probe in 2026 loops",
      "Resume format that survived the hiring-committee packet",
      "How earners used mock interviews with current Googlers before onsites",
    ],
    faqs: [
      {
        q: "What is the Google interview process for software engineers?",
        a: "Typically recruiter screen, technical phone/virtual, 4–5 onsite-style rounds, then hiring committee. HIDI playbooks cover pacing, packet mistakes, and how earners recovered from a mixed round.",
      },
      {
        q: "Are these real interview questions asked at Google?",
        a: "We publish the question *types* and follow-ups earners remember. Confidential problem statements stay out of public teasers.",
      },
    ],
    relatedBlogSlugs: [
      "real-interview-questions-asked-at-companies",
      "how-to-stand-out-in-a-job-application",
      "insider-interview-tips-from-employees",
    ],
    relatedPlaybookSlugs: ["software-engineer-amazon", "data-analyst-meta"],
    keywordIds: LONG_TAIL_IDS,
  },
  {
    slug: "registered-nurse-nhs-uk",
    role: "Registered Nurse",
    company: "NHS Trusts",
    country: "United Kingdom",
    industry: "Healthcare",
    h1: "How to get hired at an NHS Trust as a registered nurse",
    description:
      "NHS registered nurse interview process, CBT/OSCE sequencing, and CV patterns from HIDI earners who converted Health & Care Worker visas.",
    highlights: [
      "NHS job description keyword mapping for Band 5 applications",
      "Values-based interview stories that hiring panels actually score",
      "CBT → OSCE → CoS timeline without wasting a job offer",
      "What to expect on the first screening call with Trust HR",
    ],
    faqs: [
      {
        q: "What are NHS Trust interview questions for registered nurses?",
        a: "Panels score NMC values, escalation, medication safety, and teamwork. Earners who converted used specific ward examples rather than generic “I am passionate about care” answers.",
      },
      {
        q: "Is this a career-change-to-nursing resume example?",
        a: "The full blueprint includes both internationally qualified nurses and career changers who completed UK-recognized conversion routes. Public teasers stay corridor-specific.",
      },
    ],
    relatedBlogSlugs: [
      "how-to-get-a-job-referral-without-connections",
      "industry-interview-questions",
      "how-to-stand-out-in-a-job-application",
    ],
    relatedPlaybookSlugs: ["registered-nurse-canada", "accountant-deloitte-uk"],
    keywordIds: LONG_TAIL_IDS,
  },
  {
    slug: "product-manager-stripe",
    role: "Product Manager",
    company: "Stripe",
    country: "Ireland",
    industry: "Tech & Engineering",
    h1: "Product manager interview questions at Stripe — screening and loop teaser",
    description:
      "Stripe product manager screening interview, product-sense and execution rounds, and a resume example pattern from HIDI earners who received offers.",
    highlights: [
      "Product-sense prompts Stripe PMs actually reuse (category, not leaked cases)",
      "Execution round: metrics, trade-offs, and stakeholder conflict",
      "Resume bullets that prove shipped impact without inflated titles",
      "Dublin / remote eligibility and visa notes from earners",
    ],
    faqs: [
      {
        q: "What are Stripe behavioral interview questions for PMs?",
        a: "Expect ownership under ambiguity, saying no to a stakeholder, and a time you shipped with incomplete data. Earners write these as decision logs, not hero stories.",
      },
      {
        q: "How do I get hired at Stripe as a product manager?",
        a: "HIDI earners combined a tight product case, a referral from someone on the team, and a CV that showed payment or marketplace domain depth.",
      },
    ],
    relatedBlogSlugs: [
      "mock-interview-practice-online",
      "insider-interview-tips-from-employees",
      "career-change-resume-tips",
    ],
    relatedPlaybookSlugs: ["software-engineer-amazon", "financial-analyst-uae"],
    keywordIds: LONG_TAIL_IDS,
  },
  {
    slug: "data-analyst-meta",
    role: "Data Analyst",
    company: "Meta",
    country: "United Kingdom",
    industry: "Tech & Engineering",
    h1: "Data analyst interview questions at Meta and the resume example that got hired",
    description:
      "Meta data analyst interview process: SQL screens, product-sense metrics, and behavioral rounds — plus how HIDI earners structured the CV that passed recruiter review.",
    highlights: [
      "SQL screen patterns (joins, window functions, funnel metrics)",
      "Product sense: defining success metrics without drowning in vanity KPIs",
      "Entry-level vs career-change resume layouts that still cleared ATS",
      "London vs remote-UK eligibility notes",
    ],
    faqs: [
      {
        q: "What should I expect in a Meta screening interview for data analyst?",
        a: "A recruiter eligibility check, then a SQL or case screen. Earners who failed usually under-specified the metric definition before writing queries.",
      },
      {
        q: "Do you have an entry-level data analyst resume example that got hired?",
        a: "Yes — the paid playbook includes an anonymized packet. This page covers the structure and the mistakes that got similar CVs rejected.",
      },
    ],
    relatedBlogSlugs: [
      "how-to-get-a-job-with-no-experience",
      "career-change-resume-tips",
      "real-interview-questions-asked-at-companies",
    ],
    relatedPlaybookSlugs: ["software-engineer-google", "accountant-deloitte-uk"],
    keywordIds: LONG_TAIL_IDS,
  },
  {
    slug: "accountant-deloitte-uk",
    role: "Accountant",
    company: "Deloitte",
    country: "United Kingdom",
    industry: "Finance & Business",
    h1: "How to get hired at Deloitte UK as an accountant",
    description:
      "Deloitte UK accountant interview process, assessment-centre style screens, and a resume example pattern from HIDI earners who converted skilled-worker offers.",
    highlights: [
      "Application form keywords that match Deloitte’s graduate and experienced-hire ATS",
      "Assessment centre: case, group, and strength-based questions",
      "Career-change-to-accounting CV layout (ACCA / ACA in progress)",
      "Skilled Worker sponsorship talking points that do not scare hiring managers",
    ],
    faqs: [
      {
        q: "What are Deloitte UK interview questions for accountants?",
        a: "Strength-based questions, a commercial-awareness case, and ethics scenarios. Earners report the case is scored more than technical IFRS recitation at experienced-hire level.",
      },
      {
        q: "Is there a career change to accountant resume example that got hired?",
        a: "The playbook includes a career-changer packet that led with transferable control and systems work, not a long unrelated job history.",
      },
    ],
    relatedBlogSlugs: [
      "career-change-resume-tips",
      "how-to-stand-out-in-a-job-application",
      "industry-interview-questions",
    ],
    relatedPlaybookSlugs: ["financial-analyst-uae", "registered-nurse-nhs-uk"],
    keywordIds: LONG_TAIL_IDS,
  },
  {
    slug: "backend-engineer-germany",
    role: "Backend Engineer",
    company: "German product companies",
    country: "Germany",
    industry: "Tech & Engineering",
    h1: "Backend engineer interview questions in Germany — EU Blue Card path",
    description:
      "German product-company backend interview loops, Chancenkarte vs EU Blue Card notes, and resume examples from HIDI earners who got hired in Berlin and Munich.",
    highlights: [
      "Take-home vs live-coding split common in German startups vs Konzerns",
      "German/English mix on the screening call — what to prepare",
      "Blue Card salary thresholds vs Chancenkarte job-seeker timing",
      "CV photo/personal-data norms vs anonymized HIDI packets",
    ],
    faqs: [
      {
        q: "What is the interview process for backend engineers in Germany?",
        a: "Often CV screen, a take-home or HackerRank, a system-design conversation, and a culture round. Konzerns add more HR process; startups move faster but expect production stories.",
      },
      {
        q: "Can I use this as an entry-level backend engineer resume example?",
        a: "The Poland junior playbook is closer for 0–2 years. This German backend pattern is aimed at 2–6 years with sponsorship needs.",
      },
    ],
    relatedBlogSlugs: [
      "industry-interview-questions",
      "how-to-get-a-job-referral-without-connections",
      "mock-interview-practice-online",
    ],
    relatedPlaybookSlugs: ["junior-software-engineer-poland", "software-engineer-amazon"],
    keywordIds: LONG_TAIL_IDS,
  },
  {
    slug: "registered-nurse-canada",
    role: "Registered Nurse",
    company: "Canadian provincial health systems",
    country: "Canada",
    industry: "Healthcare",
    h1: "Registered nurse interview questions in Canada and the resume that got hired",
    description:
      "Express Entry healthcare-category nurses: screening interviews, NNAS/provincial licensing sequence, and CV patterns from HIDI earners who landed Canadian offers.",
    highlights: [
      "Provincial job-board keywords vs generic “healthcare professional” CVs",
      "Behavioral questions scored against CNO / provincial standards",
      "What recruiters ask about NNAS, IELTS/CELBAN, and start dates",
      "How earners timed applications around category-based Express Entry draws",
    ],
    faqs: [
      {
        q: "What should I expect in a Canadian RN screening interview?",
        a: "Eligibility (license, language, start date), then clinical scenario questions. Earners who converted answered with Canadian terminology even if trained elsewhere.",
      },
      {
        q: "How did HIDI earners get hired without a local network?",
        a: "They combined a corridor-specific CV, provincial applications, and HIDI earner referrals into units that were already sponsoring internationally educated nurses.",
      },
    ],
    relatedBlogSlugs: [
      "how-to-get-a-job-referral-without-connections",
      "how-to-get-a-job-with-no-experience",
      "industry-interview-questions",
    ],
    relatedPlaybookSlugs: ["registered-nurse-nhs-uk", "backend-engineer-germany"],
    keywordIds: LONG_TAIL_IDS,
  },
  {
    slug: "financial-analyst-uae",
    role: "Financial Analyst",
    company: "Gulf financial institutions",
    country: "United Arab Emirates",
    industry: "Finance & Business",
    h1: "Financial analyst interview questions in the UAE — how earners got hired",
    description:
      "UAE financial-analyst screening and case interviews, resume example patterns, and Golden Visa / employment-visa notes from anonymized HIDI earners.",
    highlights: [
      "Case interview: three-statement stories hiring managers in DIFC actually use",
      "Excel modeling tests vs “walk me through this variance” screens",
      "Relocation and notice-period questions that stall offers",
      "Salary negotiation after offer — what earners asked for without losing the packet",
    ],
    faqs: [
      {
        q: "What is the UAE interview process for financial analysts?",
        a: "HR screen, technical/case, hiring-manager fit, then an offer contingent on visa medicals. Earners say the case is where most international CVs fail.",
      },
      {
        q: "Do you cover salary negotiation after offer?",
        a: "The paid playbook includes compensation bands earners observed. This teaser covers *when* to negotiate so you do not reopen visa timing.",
      },
    ],
    relatedBlogSlugs: [
      "how-to-stand-out-in-a-job-application",
      "career-change-resume-tips",
      "insider-interview-tips-from-employees",
    ],
    relatedPlaybookSlugs: ["accountant-deloitte-uk", "product-manager-stripe"],
    keywordIds: [...LONG_TAIL_IDS, 35],
  },
];

export function getPlaybook(slug: string): PlaybookMeta | undefined {
  return PLAYBOOKS.find((item) => item.slug === slug);
}
