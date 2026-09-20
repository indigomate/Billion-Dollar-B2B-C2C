import { useParams } from "react-router-dom";
import { getGuideBySlug } from "../../data/corridor-education";
import { getPlaybook } from "../../seo/playbooks";
import {
  EDUCATION_DISCLAIMER,
  educationGuidePath,
  kindLabel,
} from "../../lib/corridor-education";
import { FaqBlock, RelatedLinks, SeoPageLayout, SignupCta } from "./SeoPageLayout";

export function GuidePublicPage() {
  const { slug = "" } = useParams();
  const guide = getGuideBySlug(slug);

  if (!guide) {
    return (
      <SeoPageLayout
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Guides", href: "/guides" },
        ]}
      >
        <h1 className="text-3xl font-semibold font-display mb-3">Guide not found</h1>
        <a href="/guides" className="text-sm font-bold text-[#107A65] underline">
          Back to corridor briefs
        </a>
      </SeoPageLayout>
    );
  }

  const relatedPlaybooks = guide.relatedPlaybookSlugs
    .map((item) => getPlaybook(item))
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .map((item) => ({ href: `/blueprints/${item.slug}`, label: item.h1 }));

  return (
    <SeoPageLayout
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Guides", href: "/guides" },
        { label: guide.h1, href: educationGuidePath(guide.slug) },
      ]}
    >
      <p className="text-xs font-bold uppercase tracking-widest text-[#107A65] mb-3">
        {guide.origin} → {guide.destination} · {guide.visaRoute}
      </p>
      <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight font-display text-[#0F2934] leading-tight mb-4">
        {guide.h1}
      </h1>
      <p className="text-base text-gray-600 leading-relaxed max-w-3xl mb-2">{guide.description}</p>
      <p className="text-xs text-gray-500 mb-8">Last checked {guide.lastChecked}. Sources linked in each step.</p>

      <ol className="space-y-5 max-w-3xl">
        {guide.modules.map((module) => (
          <li key={module.id} className="rounded-2xl border border-gray-200 bg-white p-6">
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#107A65]">
              {kindLabel(module.kind)} · step {module.step}
            </p>
            <h2 className="text-lg font-semibold text-[#0F2934] mt-2 mb-2">{module.headline}</h2>
            <p className="text-sm text-gray-600 leading-relaxed">{module.body}</p>
            {module.procedure ? (
              <p className="mt-3 text-sm text-[#0F2934] leading-relaxed">
                <span className="font-semibold">On the job: </span>
                {module.procedure}
              </p>
            ) : null}
            <ul className="mt-3 space-y-1">
              {module.sources.map((source) => (
                <li key={source.url}>
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-semibold text-[#107A65] underline"
                  >
                    {source.label}
                  </a>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>

      <FaqBlock items={guide.faqs} />
      <SignupCta label="Turn this corridor brief into live jobs, a 10-token match report, and a HIDI apply kit." />
      <RelatedLinks title="Related blueprints" items={relatedPlaybooks} />
      <p className="mt-10 text-xs text-gray-500 leading-relaxed">{EDUCATION_DISCLAIMER}</p>
    </SeoPageLayout>
  );
}
