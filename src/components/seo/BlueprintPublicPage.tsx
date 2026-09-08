import { useMemo } from "react";
import { useParams } from "react-router-dom";
import { getPlaybook } from "../../seo/playbooks";
import { ARTICLES } from "../../seo/articles";
import { loadMarkdownBySlug, markdownToHtml } from "../../seo/markdown";
import { FaqBlock, RelatedLinks, SeoPageLayout, WaitlistCta } from "./SeoPageLayout";

export function BlueprintPublicPage() {
  const { slug = "" } = useParams();
  const playbook = getPlaybook(slug);
  const bodies = useMemo(() => loadMarkdownBySlug(), []);
  const html = playbook ? markdownToHtml(bodies[playbook.slug] || "") : "";

  if (!playbook) {
    return (
      <SeoPageLayout
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Blueprints", href: "/blueprints" },
        ]}
      >
        <h1 className="text-3xl font-semibold font-display mb-3">Blueprint not published yet</h1>
        <p className="text-gray-600 mb-6">
          That long-tail playbook is not in the public catalog. Browse verified teasers or join the waitlist.
        </p>
        <a href="/blueprints" className="text-sm font-bold text-[#107A65] underline">
          Back to blueprints
        </a>
      </SeoPageLayout>
    );
  }

  const relatedPlaybooks = playbook.relatedPlaybookSlugs
    .map((item) => getPlaybook(item))
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .map((item) => ({ href: `/blueprints/${item.slug}`, label: item.h1 }));
  const relatedArticles = ARTICLES.filter((article) =>
    playbook.relatedBlogSlugs.includes(article.slug)
  ).map((article) => ({ href: `/blog/${article.slug}`, label: article.h1 }));

  return (
    <SeoPageLayout
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Blueprints", href: "/blueprints" },
        { label: playbook.role, href: `/blueprints/${playbook.slug}` },
      ]}
    >
      <p className="text-xs font-bold uppercase tracking-widest text-[#107A65] mb-3">
        {playbook.role} · {playbook.company} · {playbook.country}
      </p>
      <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight font-display text-[#0F2934] leading-tight mb-4">
        {playbook.h1}
      </h1>
      <p className="text-base text-gray-600 leading-relaxed mb-8">{playbook.description}</p>

      <ul className="grid sm:grid-cols-2 gap-3 mb-8">
        {playbook.highlights.map((item) => (
          <li key={item} className="rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-700">
            {item}
          </li>
        ))}
      </ul>

      {html ? (
        <article className="max-w-3xl" dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <p className="text-sm text-gray-600 max-w-3xl leading-relaxed">
          This public page is a teaser. The full anonymized packet — resume example that got hired, screening
          notes, and interview-process write-up — unlocks inside HIDI.
        </p>
      )}

      <FaqBlock items={playbook.faqs} />
      <WaitlistCta label={`Unlock the full ${playbook.role} playbook for ${playbook.company} and book a mock interview with a verified earner.`} />
      <RelatedLinks title="Related blueprints" items={relatedPlaybooks} />
      <RelatedLinks title="Related guides" items={relatedArticles} />
    </SeoPageLayout>
  );
}
