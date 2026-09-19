import {
  educationGuidePath,
  educationLearnPath,
  type CorridorGuide,
  type EducationMinPlan,
  type EducationModule,
  type EducationKind,
  type EducationSeries,
} from "../lib/corridor-education";

function mod(opts: {
  guideId: string;
  series: EducationSeries;
  kind: EducationKind;
  step: number;
  minPlan: EducationMinPlan;
  slug: string;
  subject: string;
  headline: string;
  teaser: string;
  body: string;
  procedure: string;
  ctaLabel?: string;
  ctaPath?: string;
  sources: EducationModule["sources"];
}): EducationModule {
  const id = `${opts.guideId}-${opts.slug}`;
  return {
    id,
    guideId: opts.guideId,
    series: opts.series,
    kind: opts.kind,
    step: opts.step,
    minPlan: opts.minPlan,
    subject: opts.subject,
    headline: opts.headline,
    teaser: opts.teaser,
    body: opts.body,
    procedure: opts.procedure,
    ctaLabel: opts.ctaLabel || "Open this brief in HIDI",
    ctaPath: opts.ctaPath || educationLearnPath(id),
    sources: opts.sources,
  };
}

const NG_UK: CorridorGuide = {
  id: "ng-uk-healthcare",
  slug: "nigeria-united-kingdom-healthcare",
  origin: "Nigeria",
  destination: "United Kingdom",
  visaRoute: "Health & Care Worker / Skilled Worker",
  track: "healthcare",
  title: "Nigeria → UK healthcare visa and apply brief",
  h1: "Nigeria to UK Skilled Worker and Health & Care visas for nurses",
  description:
    "How Nigerian nurses and allied-health professionals get a licensed UK sponsor, NMC registration, and a first honest recruiter answer — not legal advice.",
  lastChecked: "2026-09-19",
  relatedPlaybookSlugs: ["registered-nurse-nhs-uk"],
  faqs: [
    {
      q: "Do I need a UK job offer before a Skilled Worker or Health & Care visa?",
      a: "Yes. Both routes need a Certificate of Sponsorship from a licensed employer. HIDI helps you find and apply to those roles. A lawyer files only after an offer exists.",
    },
    {
      q: "What should I say when a UK recruiter asks if I need a visa?",
      a: "Name the route and that you need a licensed sponsor. Do not say “I will figure it out after I land.” That is how screens die in the first 90 seconds.",
    },
  ],
  modules: [
    mod({
      guideId: "ng-uk-healthcare",
      series: "welcome",
      kind: "visa_step",
      step: 1,
      minPlan: "free",
      slug: "welcome-1",
      subject: "Nigeria → UK · your Health & Care / Skilled Worker map",
      headline: "You need a licensed UK sponsor — not a tourist stamp",
      teaser:
        "UK Health & Care and Skilled Worker visas start with a Certificate of Sponsorship from a licensed employer, not a visa run from Nigeria.",
      body: "The UK does not let you arrive as a visitor and “convert” into a nurse role. A licensed sponsor assigns a Certificate of Sponsorship, the job must meet the going rate for that occupation, and you apply from outside the UK in most first-time cases. Health & Care Worker is the cheaper sibling of Skilled Worker when the job is on the eligible health list (NHS and many care employers). HIDI’s job board is where you find those listings. HIDI is not the Home Office and cannot issue a COS.",
      procedure:
        "On UK healthcare applications, put NMC status (or your planned test date) in the first screen. Recruiters bin CVs that hide registration.",
      ctaLabel: "Open UK healthcare jobs",
      ctaPath: "/dashboard/opportunities?from=brief",
      sources: [
        { label: "GOV.UK Skilled Worker visa", url: "https://www.gov.uk/skilled-worker-visa" },
        { label: "GOV.UK Health and Care Worker visa", url: "https://www.gov.uk/health-care-worker-visa" },
        { label: "UKVI register of licensed sponsors", url: "https://www.gov.uk/government/publications/register-of-licensed-sponsors-workers" },
      ],
    }),
    mod({
      guideId: "ng-uk-healthcare",
      series: "welcome",
      kind: "job_procedure",
      step: 2,
      minPlan: "free",
      slug: "welcome-2",
      subject: "Nigeria → UK · the recruiter line that keeps the call alive",
      headline: "Say the visa line in the first 90 seconds",
      teaser:
        "UK recruiters ask visa status immediately. A one-line Health & Care / Skilled Worker answer keeps the screen; “I’ll sort it later” ends it.",
      body: "NHS and private healthcare recruiters are trained to drop candidates who sound visa-unclear. The line that works: “I am applying from Nigeria. I need a licensed sponsor on the Health and Care Worker or Skilled Worker route, and I have started NMC.” Then stop talking. Do not volunteer family dependents, IELTS drama, or a two-year plan to “maybe do Canada instead.” If they cannot sponsor, you want that no in minute one — not after a 40-token apply.",
      procedure:
        "Open the listing, confirm the employer is a licensed sponsor, then run the HIDI match report before you spend an apply. The report’s visa section should echo this corridor, not a generic H-1B line.",
      ctaLabel: "Run a 10-token match report",
      ctaPath: "/dashboard/opportunities?panel=report&from=brief",
      sources: [
        { label: "NMC Register / join the register", url: "https://www.nmc.org.uk/registration/joining-the-register/" },
        { label: "GOV.UK Health and Care Worker visa", url: "https://www.gov.uk/health-care-worker-visa" },
      ],
    }),
    mod({
      guideId: "ng-uk-healthcare",
      series: "welcome",
      kind: "visa_step",
      step: 3,
      minPlan: "free",
      slug: "welcome-3",
      subject: "Nigeria → UK · the document that delays every nurse",
      headline: "NMC and English tests delay more visas than the Home Office form",
      teaser:
        "Most Nigeria → UK nursing timelines slip on NMC CBT/OSCE and English evidence, not on the visa form itself.",
      body: "Collect police clearance, degree transcripts, and English (IELTS Academic or OET) while you hunt. NMC registration is a separate gate from UKVI. Employers who sponsor still need you on a path to the register. Do not pay a “visa agent” in Lagos who promises a COS without a named NHS or care employer. When an offer exists, a licensed UK immigration lawyer files — HIDI earners only tell you what they did.",
      procedure:
        "On the CV, one line: “NMC: in progress — CBT booked / OSCE planned.” Inventing a PIN is how you get fired after onboarding.",
      ctaLabel: "Start Starter to apply with HIDI",
      ctaPath: "/dashboard/wallet?from=brief",
      sources: [
        { label: "NMC English language requirements", url: "https://www.nmc.org.uk/registration/joining-the-register/english-language-requirements/" },
        { label: "GOV.UK visa fees", url: "https://www.gov.uk/health-care-worker-visa" },
      ],
    }),
    mod({
      guideId: "ng-uk-healthcare",
      series: "library",
      kind: "visa_step",
      step: 4,
      minPlan: "starter",
      slug: "cos-salary",
      subject: "Nigeria → UK · COS and the going rate",
      headline: "The offer letter is not a visa. The COS is.",
      teaser: "A UK healthcare offer only becomes a visa path when a licensed sponsor assigns a Certificate of Sponsorship at the going rate.",
      body: "Ask the recruiter which licence they hold and who assigns the COS. If they say “HR will handle it after you start,” walk. Check the occupation code and going rate on GOV.UK — care roles and Band 5 nursing have different floors. HIDI cannot certify a salary. Use the listing + report to decide whether the role is real enough to spend apply tokens.",
      procedure:
        "Save the listing in HIDI, generate the report, and only then apply. You want a tracked kit if the sponsor later asks for the CV you actually sent.",
      sources: [
        { label: "GOV.UK Skilled Worker going rates", url: "https://www.gov.uk/skilled-worker-visa" },
        { label: "Register of licensed sponsors", url: "https://www.gov.uk/government/publications/register-of-licensed-sponsors-workers" },
      ],
    }),
    mod({
      guideId: "ng-uk-healthcare",
      series: "library",
      kind: "job_procedure",
      step: 5,
      minPlan: "starter",
      slug: "nhs-apply",
      subject: "Nigeria → UK · how NHS and care applications actually run",
      headline: "NHS jobs are a portal, a values screen, then occupancy — not a LinkedIn easy-apply",
      teaser: "UK healthcare hiring expects Trac/NHS Jobs forms, a values-based screen, and proof you can start a PIN — not a generic US-style resume blast.",
      body: "Use a UK-formatted CV (no photo, no age). Mirror the person spec keywords. For NHS, complete every supporting-information box; empty boxes are a reject. Care homes may move faster but still need Right to Work planning. HIDI’s industry CV is for that person spec, not for a US letter-size creative template.",
      procedure:
        "Upload your source CV in HIDI, run Industry CV against one live NHS or care listing, then apply through the employer portal and tap Apply with HIDI so the tracker stays honest.",
      sources: [
        { label: "NHS Jobs", url: "https://www.jobs.nhs.uk/" },
        { label: "NMC join the register", url: "https://www.nmc.org.uk/registration/joining-the-register/" },
      ],
    }),
    mod({
      guideId: "ng-uk-healthcare",
      series: "library",
      kind: "visa_step",
      step: 6,
      minPlan: "pro",
      slug: "dependants-ilets",
      subject: "Nigeria → UK · IHS, dependants, and English evidence",
      headline: "Budget the Immigration Health Surcharge before you celebrate the offer",
      teaser: "Health & Care Worker applicants often pay a lower IHS than general Skilled Worker — confirm the live GOV.UK fee table, not a WhatsApp flyer.",
      body: "Fees, IHS, and dependant rules change. Read the GOV.UK page dated this month. English evidence for UKVI and for NMC are not always the same test. Do not reuse a 2018 IELTS without checking expiry. When the offer is real, a legal partner files; HIDI stops at process education and the apply kit.",
      procedure: "If you have dependents, say so after the sponsor is confirmed — not in the first recruiter sentence.",
      sources: [
        { label: "GOV.UK visa fees", url: "https://www.gov.uk/government/publications/visa-regulations-revised-table" },
        { label: "NMC English language requirements", url: "https://www.nmc.org.uk/registration/joining-the-register/english-language-requirements/" },
      ],
    }),
    mod({
      guideId: "ng-uk-healthcare",
      series: "library",
      kind: "job_procedure",
      step: 7,
      minPlan: "pro",
      slug: "interview-loop",
      subject: "Nigeria → UK · NHS interview loop",
      headline: "Values, scenario, then “when can you land”",
      teaser: "UK healthcare interviews test NMC values and clinical scenarios before they test your relocation story.",
      body: "Prepare STAR stories for compassion, safety, and escalation. Know the ward or care setting in the advert. Relocation timing comes last: give a range tied to NMC and visa processing, not a fantasy date. A corridor blueprint from someone who already joined that trust beats a generic interview book.",
      procedure: "Book a HIDI mentor who placed into UK healthcare if the loop includes a values panel you have never sat.",
      sources: [
        { label: "NHS Constitution values", url: "https://www.gov.uk/government/publications/the-nhs-constitution-for-england" },
      ],
    }),
  ],
};

const KE_DE: CorridorGuide = {
  id: "ke-de-it",
  slug: "kenya-germany-software",
  origin: "Kenya",
  destination: "Germany",
  visaRoute: "EU Blue Card & Chancenkarte",
  track: "it",
  title: "Kenya → Germany EU Blue Card and Opportunity Card brief",
  h1: "Kenya to Germany EU Blue Card salary and job-seeker (Chancenkarte) path for software engineers",
  description:
    "How Kenyan software engineers talk about Blue Card salary floors, recognition, and German hiring loops without sounding like they will “figure the visa later.”",
  lastChecked: "2026-09-19",
  relatedPlaybookSlugs: ["backend-engineer-germany"],
  faqs: [
    {
      q: "Do I need German to get a Blue Card tech job?",
      a: "Many product firms hire in English. Public-sector and Mittelstand roles often want German. The visa floor is salary and qualification, not a Goethe certificate — but interviews still fail on language mismatch.",
    },
    {
      q: "Is the Opportunity Card (Chancenkarte) a work visa?",
      a: "It is a job-seeker residence title with point rules and limited work while you search. A Blue Card is the employment title after a qualifying offer. Do not treat them as the same stamp.",
    },
  ],
  modules: [
    mod({
      guideId: "ke-de-it",
      series: "welcome",
      kind: "visa_step",
      step: 1,
      minPlan: "free",
      slug: "welcome-1",
      subject: "Kenya → Germany · Blue Card vs Opportunity Card",
      headline: "A German tech offer is a salary-floor problem first",
      teaser:
        "EU Blue Card needs a qualifying German job and a salary that clears the official floor. The Opportunity Card is a job-seeker title, not a work visa.",
      body: "Make-it-in-Germany and the Federal Office publish the live Blue Card salary thresholds — they move. Shortage occupations can use a lower floor. The Opportunity Card (Chancenkarte) lets some candidates search from Germany under points rules; it is not permission to start a full engineering job tomorrow. HIDI listings that say “remote, worldwide” may still be Germany-contract only. Confirm the employer hires non-EU talent before you spend tokens.",
      procedure:
        "In the first German recruiter screen, say: “I am in Kenya. I need an EU Blue Card or a sponsor who already hires non-EU engineers.” Do not say you will freelance on a tourist entry.",
      ctaLabel: "Open Germany-corridor jobs",
      ctaPath: "/dashboard/opportunities?from=brief",
      sources: [
        { label: "Make it in Germany — EU Blue Card", url: "https://www.make-it-in-germany.com/en/visa-residence/types/eu-blue-card" },
        { label: "Make it in Germany — Opportunity Card", url: "https://www.make-it-in-germany.com/en/visa-residence/types/opportunity-card" },
      ],
    }),
    mod({
      guideId: "ke-de-it",
      series: "welcome",
      kind: "job_procedure",
      step: 2,
      minPlan: "free",
      slug: "welcome-2",
      subject: "Kenya → Germany · the 90-second visa line",
      headline: "German hiring managers ghost “I’ll relocate somehow”",
      teaser:
        "German tech screens ask location and permit in the same breath as stack. Name Blue Card or Chancenkarte; do not improvise a tourist conversion.",
      body: "Berlin and Munich product companies are used to Blue Card hires. They are not used to vague “I can come next month.” Give a stack sentence, then permit sentence, then notice period. If the role is contractor-of-record or “must already live in the EU,” skip it — that listing will waste a report.",
      procedure:
        "Filter HIDI to destination Germany plus open-remote that does not demand local presence. Run the report and read the visa bullets before the apply.",
      ctaLabel: "Run a match report",
      ctaPath: "/dashboard/opportunities?panel=report&from=brief",
      sources: [
        { label: "Make it in Germany — working in Germany", url: "https://www.make-it-in-germany.com/en/working-in-germany" },
      ],
    }),
    mod({
      guideId: "ke-de-it",
      series: "welcome",
      kind: "visa_step",
      step: 3,
      minPlan: "free",
      slug: "welcome-3",
      subject: "Kenya → Germany · degree recognition is the silent delay",
      headline: "Anabin and degree proof delay more Blue Cards than the interview",
      teaser:
        "Germany checks whether your Kenyan degree is comparable. Start Anabin / ZAB evidence while you apply — not after the offer.",
      body: "Look up your university on Anabin. If it is not H+ with a matching Abschluss, budget time for a Statement of Comparability. Employers who have never hired Kenyan talent will freeze. A HIDI earner who already relocated can tell you which firms are used to the paperwork. A lawyer files the visa; they do not magically make Anabin faster.",
      procedure: "Add a CV line: “BSc Computer Science, [university] — Anabin check in progress.” Never invent a German equivalent title.",
      ctaLabel: "Start Starter to apply with HIDI",
      ctaPath: "/dashboard/wallet?from=brief",
      sources: [
        { label: "Anabin database", url: "https://anabin.kmk.org/anabin.html" },
        { label: "ZAB Statement of Comparability", url: "https://www.kmk.org/zab/central-office-for-foreign-education.html" },
      ],
    }),
    mod({
      guideId: "ke-de-it",
      series: "library",
      kind: "visa_step",
      step: 4,
      minPlan: "starter",
      slug: "salary-floor",
      subject: "Kenya → Germany · check this year’s Blue Card floor",
      headline: "If the offer is below the published floor, it is not a Blue Card",
      teaser: "Blue Card salary thresholds are official and they change. Read Make-it-in-Germany for this year before you celebrate a German offer.",
      body: "Shortage occupation reductions exist for some IT roles — still confirm the live number. A contract house that undercuts the floor cannot “make it work on a freelance visa.” HIDI will not invent a number in a report; we point you at the source.",
      procedure: "When a recruiter names a band, compare it to the official floor before you spend apply tokens.",
      sources: [
        { label: "Make it in Germany — EU Blue Card", url: "https://www.make-it-in-germany.com/en/visa-residence/types/eu-blue-card" },
      ],
    }),
    mod({
      guideId: "ke-de-it",
      series: "library",
      kind: "job_procedure",
      step: 5,
      minPlan: "starter",
      slug: "german-apply",
      subject: "Kenya → Germany · how German tech applications run",
      headline: "PDF CV, no photo debate, and a GitHub that matches the stack",
      teaser: "German product firms want a tight PDF, a public repo or work sample, and a clear earliest start — not a two-page cover-letter essay.",
      body: "Lead with stack and impact metrics. Put Berlin/Munich willingness in the header only if you mean it. English CVs are fine at many startups; include a German line if you have it. HIDI’s industry CV should keep employers and dates you actually have.",
      procedure: "Tailor one CV per listing in HIDI. Do not shotgun the same Nairobi CV to 40 German ATS boards.",
      sources: [
        { label: "Make it in Germany — finding a job", url: "https://www.make-it-in-germany.com/en/working-in-germany/job-listings" },
      ],
    }),
    mod({
      guideId: "ke-de-it",
      series: "library",
      kind: "visa_step",
      step: 6,
      minPlan: "pro",
      slug: "mission-appointment",
      subject: "Kenya → Germany · Nairobi appointment reality",
      headline: "The embassy slot is part of the offer timeline",
      teaser: "A signed German contract is not a start date. Build visa-centre wait into the notice you give your current employer.",
      body: "Check the German mission in Kenya for the current appointment channel. Bring degree proofs, the contract, and Blue Card checklist items exactly as listed. HIDI does not book embassy slots.",
      procedure: "Give hiring managers a start window, not a Tuesday. That is how you keep the offer while the mission books you.",
      sources: [
        { label: "German missions in Kenya", url: "https://nairobi.diplo.de/" },
      ],
    }),
    mod({
      guideId: "ke-de-it",
      series: "library",
      kind: "job_procedure",
      step: 7,
      minPlan: "pro",
      slug: "interview-loop",
      subject: "Kenya → Germany · typical German engineering loop",
      headline: "Recruiter, live coding, system design, then team fit — permit last",
      teaser: "German tech loops look like other EU product firms. Visa comes after they want you, but they will still ask in round one.",
      body: "Prepare a 45-minute coding round and a design conversation. Works council / Betriebsrat questions can appear at bigger firms. Use a Germany backend playbook if you unlocked one.",
      procedure: "After a verbal yes, send the HIDI-tailored CV and a one-pager of degree + Anabin status to HR so visa prep starts the same week.",
      sources: [
        { label: "Make it in Germany — visa types", url: "https://www.make-it-in-germany.com/en/visa-residence/types" },
      ],
    }),
  ],
};

const GH_CA: CorridorGuide = {
  id: "gh-ca-healthcare",
  slug: "ghana-canada-healthcare",
  origin: "Ghana",
  destination: "Canada",
  visaRoute: "Express Entry + provincial nursing registration",
  track: "healthcare",
  title: "Ghana → Canada Express Entry and nursing registration brief",
  h1: "Ghana to Canada Express Entry healthcare: ECA, language, and provincial nursing registration",
  description:
    "How Ghanaian nurses and allied-health professionals sequence ECA, language tests, Express Entry, and the provincial college — without treating IRCC like a job board.",
  lastChecked: "2026-09-19",
  relatedPlaybookSlugs: ["registered-nurse-canada"],
  faqs: [
    {
      q: "Can I move to Canada as a nurse with only a Ghana licence?",
      a: "No. You need the provincial college (NNAS / provincial body) plus an immigration path such as Express Entry or a provincial nominee. Those are parallel tracks, not one form.",
    },
    {
      q: "Does a Canadian job offer replace Express Entry?",
      a: "A valid offer can add CRS points or support some provincial streams. It is not automatic permanent residence. Confirm the live IRCC page.",
    },
  ],
  modules: [
    mod({
      guideId: "gh-ca-healthcare",
      series: "welcome",
      kind: "visa_step",
      step: 1,
      minPlan: "free",
      slug: "welcome-1",
      subject: "Ghana → Canada · Express Entry is points, not a vacancy",
      headline: "Canada healthcare PR is a CRS score plus a provincial licence",
      teaser:
        "Express Entry ranks profiles. Nursing still needs the provincial college. A job listing is not a visa.",
      body: "Create an Express Entry profile only when language tests and an Educational Credential Assessment are ready. Draws can be category-based (healthcare) — those cut-offs change. HIDI jobs help you practice Canadian applications and, if a sponsor appears, strengthen a provincial story. IRCC is the authority. HIDI is the apply kit and the corridor briefing.",
      procedure:
        "Do not tell a Canadian recruiter “I just need you to PR me.” Tell them your NNAS/college status and that you can start when the province and IRCC allow.",
      ctaLabel: "Open Canada-corridor jobs",
      ctaPath: "/dashboard/opportunities?from=brief",
      sources: [
        { label: "IRCC Express Entry", url: "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry.html" },
        { label: "IRCC healthcare category", url: "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/submit-profile/rounds-invitations.html" },
      ],
    }),
    mod({
      guideId: "gh-ca-healthcare",
      series: "welcome",
      kind: "job_procedure",
      step: 2,
      minPlan: "free",
      slug: "welcome-2",
      subject: "Ghana → Canada · the recruiter line",
      headline: "Canadian managers hire nurses who already know the college",
      teaser:
        "Name NNAS or the provincial college in sentence one. “I will register after I land” is why Ghanaian CVs die in Ontario inboxes.",
      body: "Canadian health employers are regulated. They ask licence first, then English/French, then start date. Your HIDI CV should show Ghana experience with metrics, then a licence status line. Do not paste a UK NMC PIN into a Canadian form.",
      procedure: "Pick one province. Mix-and-match Ontario + Alberta + a UK backup in one email is a reject.",
      ctaLabel: "Run a match report",
      ctaPath: "/dashboard/opportunities?panel=report&from=brief",
      sources: [
        { label: "NNAS (nursing)", url: "https://www.nnas.ca/" },
        { label: "IRCC Express Entry", url: "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry.html" },
      ],
    }),
    mod({
      guideId: "gh-ca-healthcare",
      series: "welcome",
      kind: "visa_step",
      step: 3,
      minPlan: "free",
      slug: "welcome-3",
      subject: "Ghana → Canada · ECA and language are the long pole",
      headline: "WES/ECA and IELTS/CELPIP take months — start them before the “perfect” job",
      teaser:
        "Express Entry will not rank you without language and an ECA. Job applications can run in parallel, not instead.",
      body: "Book IELTS General or CELPIP. Order an ECA for your Ghana credentials from a designated organization. Keep PDFs. WhatsApp “PR consultants” who ask you to deposit tuition for a fake college are not IRCC. When you have an ITA, a licensed Canadian practitioner can review forms. HIDI will not fill IMM forms.",
      procedure: "Put test dates on the CV. Recruiters treat “planning to write IELTS” as not ready.",
      ctaLabel: "Start Starter to apply with HIDI",
      ctaPath: "/dashboard/wallet?from=brief",
      sources: [
        { label: "IRCC language tests", url: "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/documents/language-requirements.html" },
        { label: "IRCC educational credential assessment", url: "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/documents/education-assessed.html" },
      ],
    }),
    mod({
      guideId: "gh-ca-healthcare",
      series: "library",
      kind: "visa_step",
      step: 4,
      minPlan: "starter",
      slug: "crs-draws",
      subject: "Ghana → Canada · category draws vs generic CRS",
      headline: "A healthcare category draw is not a promise you will be picked",
      teaser: "IRCC publishes round cut-offs. HIDI will not guess next week’s score. Read the latest round of invitations page.",
      body: "Keep your profile honest. Inflated work history is misrepresentation. Use HIDI to land Canadian-style applications if a province or employer is in play, not to fabricate CRS points.",
      procedure: "If a listing requires “eligible to work in Canada,” skip it until you are. Spending apply tokens there is waste.",
      sources: [
        { label: "Rounds of invitations", url: "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/submit-profile/rounds-invitations.html" },
      ],
    }),
    mod({
      guideId: "gh-ca-healthcare",
      series: "library",
      kind: "job_procedure",
      step: 5,
      minPlan: "starter",
      slug: "canadian-apply",
      subject: "Ghana → Canada · how health applications run",
      headline: "Provincial job boards, then a college-aware CV",
      teaser: "Canadian health hiring wants a licence number or a clear NNAS file — plus immunization and police checks later, not in the first PDF.",
      body: "Use a Canadian CV length. Spell the province. Apply on the employer’s portal, not only LinkedIn Easy Apply. HIDI Apply with HIDI is for tracking after the portal submit.",
      procedure: "Generate the industry CV against one provincial listing. Do not reuse a Ghana Ministry letterhead CV.",
      sources: [
        { label: "Job Bank Canada", url: "https://www.jobbank.gc.ca/" },
        { label: "NNAS", url: "https://www.nnas.ca/" },
      ],
    }),
    mod({
      guideId: "gh-ca-healthcare",
      series: "library",
      kind: "visa_step",
      step: 6,
      minPlan: "pro",
      slug: "pnp-vs-ee",
      subject: "Ghana → Canada · PNP vs federal Express Entry",
      headline: "A provincial nominee is a second door, not a shortcut WhatsApp form",
      teaser: "Some provinces nominate healthcare workers. Each has its own portal and licence rules. HIDI does not submit PNP forms.",
      body: "If a recruiter mentions a provincial nominee, ask which stream and whether the employer is eligible. Then talk to licensed counsel. HIDI’s job is the listing, the report, and the CV.",
      procedure: "Keep one Canada corridor in HIDI settings so jobs and this brief stay on the same province story.",
      sources: [
        { label: "IRCC provincial nominees", url: "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/provincial-nominees.html" },
      ],
    }),
    mod({
      guideId: "gh-ca-healthcare",
      series: "library",
      kind: "job_procedure",
      step: 7,
      minPlan: "pro",
      slug: "interview-loop",
      subject: "Ghana → Canada · health interview loop",
      headline: "Behavioural, clinical scenario, then status",
      teaser: "Canadian nurse interviews test safety and communication. Immigration status is a closer, not the opener you ramble.",
      body: "Prepare CNO/CRNBC-style scenarios. Know the unit. If they ask status, give college + language + EE/PNP in one sentence. Unlock the Canada RN playbook if you have tokens for a blueprint.",
      procedure: "After a panel, send a thank-you that repeats licence status and earliest start — not a new visa essay.",
      sources: [
        { label: "IRCC work in Canada", url: "https://www.canada.ca/en/immigration-refugees-citizenship/services/work-canada.html" },
      ],
    }),
  ],
};

export const CORRIDOR_GUIDES: CorridorGuide[] = [NG_UK, KE_DE, GH_CA];

export function getGuideBySlug(slug: string): CorridorGuide | undefined {
  return CORRIDOR_GUIDES.find((guide) => guide.slug === slug);
}

export function getGuideById(id: string): CorridorGuide | undefined {
  return CORRIDOR_GUIDES.find((guide) => guide.id === id);
}

export function getModuleById(id: string): EducationModule | undefined {
  for (const guide of CORRIDOR_GUIDES) {
    const found = guide.modules.find((module) => module.id === id);
    if (found) return found;
  }
  return undefined;
}

export function publicGuideHrefs(): Array<{ href: string; label: string }> {
  return CORRIDOR_GUIDES.map((guide) => ({
    href: educationGuidePath(guide.slug),
    label: guide.h1,
  }));
}
