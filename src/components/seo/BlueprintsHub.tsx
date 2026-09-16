import { useEffect, useState } from "react";
import { PLAYBOOKS } from "../../seo/playbooks";
import { getApiUrl } from "../../lib/api-config";
import { FaqBlock, RelatedLinks, SeoPageLayout, SignupCta } from "./SeoPageLayout";

interface LiveTeaser {
  source: "seed" | "live";
  slug: string;
  title: string;
  role_title: string;
  company_name: string;
  destination_country: string;
  industry_track: string;
  description_text: string;
}

const HUB_FAQS = [
  {
    q: "What is a CV blueprint template on HIDI?",
    a: "An anonymized placement packet from someone who already got hired — resume structure, interview loop notes, and corridor timing — not a blank Canva template.",
  },
  {
    q: "Can I book a mock interview with real employees?",
    a: "Yes. After you unlock a corridor, you can book escrowed 1-on-1s with verified earners. Public pages are teasers; the session is the product.",
  },
  {
    q: "Is interview simulation practice free?",
    a: "These teasers and journal articles are free. Live mock interviews with employees are paid and held in escrow until the session completes.",
  },
];

export function BlueprintsHub() {
  const [liveExtra, setLiveExtra] = useState<LiveTeaser[]>([]);

  useEffect(() => {
    fetch(getApiUrl("/api/seo/blueprints"))
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const rows = Array.isArray(data?.blueprints) ? (data.blueprints as LiveTeaser[]) : [];
        const seedSlugs = new Set(PLAYBOOKS.map((item) => item.slug));
        setLiveExtra(rows.filter((row) => row.source === "live" && row.slug && !seedSlugs.has(row.slug)));
      })
      .catch(() => setLiveExtra([]));
  }, []);

  return (
    <SeoPageLayout
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Blueprints", href: "/blueprints" },
      ]}
    >
      <p className="text-xs font-bold uppercase tracking-widest text-[#107A65] mb-3">Placement blueprints</p>
      <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight font-display text-[#0F2934] leading-tight mb-4">
        Verified resume examples that got hired — plus mock interviews with real employees
      </h1>
      <p className="text-base sm:text-lg text-gray-600 leading-relaxed max-w-3xl mb-10">
        Copy the structure of a resume that got someone hired. Then practise the loop with people who already
        sit in the role. HIDI is a career mentor marketplace, not a generic template mill.
      </p>

      <div className="grid sm:grid-cols-2 gap-4 mb-12">
        {PLAYBOOKS.map((playbook) => (
          <a
            key={playbook.slug}
            href={`/blueprints/${playbook.slug}`}
            className="rounded-2xl border border-gray-200 bg-white p-5 hover:border-[#107A65]/40 hover:shadow-sm transition-all"
          >
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#107A65] mb-2">
              {playbook.industry} · {playbook.country}
            </p>
            <h2 className="text-base font-semibold text-[#0F2934] mb-2 leading-snug">{playbook.h1}</h2>
            <p className="text-xs text-gray-500 leading-relaxed line-clamp-3">{playbook.description}</p>
            <p className="mt-3 text-xs font-bold text-[#107A65]">
              {playbook.role} @ {playbook.company} →
            </p>
          </a>
        ))}
      </div>

      {liveExtra.length > 0 && (
        <section className="mb-12">
          <h2 className="text-xl font-semibold font-display mb-4">Live marketplace listings</h2>
          <ul className="space-y-3">
            {liveExtra.map((item) => (
              <li key={item.slug} className="rounded-xl border border-dashed border-gray-200 bg-white p-4">
                <p className="text-sm font-semibold text-[#0F2934]">
                  {item.role_title}
                  {item.company_name ? ` · ${item.company_name}` : ""}
                </p>
                <p className="text-xs text-gray-500 mt-1">{item.description_text || item.destination_country}</p>
                <a href="/signup?role=seeker" className="text-xs font-bold text-[#107A65] mt-2 inline-block">
                  Create a free account to unlock →
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <FaqBlock items={HUB_FAQS} />
      <SignupCta label="Unlock full CV blueprint templates and book a mock interview with an employee who already got hired." />
      <RelatedLinks
        title="Read first"
        items={[
          { href: "/blog/mock-interview-practice-online", label: "Mock interview practice online" },
          { href: "/blog/real-interview-questions-asked-at-companies", label: "Real interview questions asked at companies" },
          { href: "/blog/career-change-resume-tips", label: "Career change resume tips" },
          { href: "/pricing", label: "1-on-1 interview coaching pricing" },
        ]}
      />
    </SeoPageLayout>
  );
}
