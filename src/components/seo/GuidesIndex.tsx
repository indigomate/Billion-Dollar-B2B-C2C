import { CORRIDOR_GUIDES } from "../../data/corridor-education";
import { EDUCATION_DISCLAIMER, educationGuidePath } from "../../lib/corridor-education";
import { SeoPageLayout } from "./SeoPageLayout";

export function GuidesIndex() {
  return (
    <SeoPageLayout
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Guides", href: "/guides" },
      ]}
    >
      <p className="text-xs font-bold uppercase tracking-widest text-[#107A65] mb-3">Corridor briefs</p>
      <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight font-display text-[#0F2934] leading-tight mb-4">
        Visa process and how hiring actually works — by corridor
      </h1>
      <p className="text-base sm:text-lg text-gray-600 leading-relaxed max-w-3xl mb-10">
        HIDI explains the public rules for a move (sponsor, licence, salary floor) and the recruiter line that
        keeps a screen alive. It is not your immigration lawyer and does not file visas.
      </p>
      <div className="space-y-4">
        {CORRIDOR_GUIDES.map((guide) => (
          <a
            key={guide.slug}
            href={educationGuidePath(guide.slug)}
            className="block rounded-2xl border border-gray-200 bg-white p-6 hover:border-[#107A65]/40 transition-colors"
          >
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#107A65]">
              {guide.origin} → {guide.destination} · {guide.visaRoute}
            </p>
            <h2 className="text-lg font-semibold text-[#0F2934] mt-2 mb-2">{guide.h1}</h2>
            <p className="text-sm text-gray-600 leading-relaxed">{guide.description}</p>
          </a>
        ))}
      </div>
      <p className="mt-10 text-xs text-gray-500 leading-relaxed">{EDUCATION_DISCLAIMER}</p>
    </SeoPageLayout>
  );
}
