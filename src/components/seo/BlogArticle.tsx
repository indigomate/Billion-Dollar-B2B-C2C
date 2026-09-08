import { useMemo } from "react";
import { useParams } from "react-router-dom";
import { getArticle } from "../../seo/articles";
import { getPlaybook } from "../../seo/playbooks";
import { loadMarkdownBySlug, markdownToHtml } from "../../seo/markdown";
import { FaqBlock, RelatedLinks, SeoPageLayout, WaitlistCta } from "./SeoPageLayout";

export function BlogArticle() {
  const { slug = "" } = useParams();
  const article = getArticle(slug);
  const bodies = useMemo(() => loadMarkdownBySlug(), []);
  const html = article ? markdownToHtml(bodies[article.slug] || "") : "";

  if (!article) {
    return (
      <SeoPageLayout
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Blog", href: "/blog" },
        ]}
      >
        <h1 className="text-3xl font-semibold font-display mb-3">Article not found</h1>
        <a href="/blog" className="text-sm font-bold text-[#107A65] underline">
          Back to journal
        </a>
      </SeoPageLayout>
    );
  }

  const relatedArticles = article.relatedArticleSlugs
    .map((item) => getArticle(item))
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .map((item) => ({ href: `/blog/${item.slug}`, label: item.h1 }));
  const relatedPlaybooks = article.relatedPlaybookSlugs
    .map((item) => getPlaybook(item))
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .map((item) => ({ href: `/blueprints/${item.slug}`, label: item.h1 }));

  return (
    <SeoPageLayout
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Blog", href: "/blog" },
        { label: article.h1, href: `/blog/${article.slug}` },
      ]}
    >
      <p className="text-xs font-bold uppercase tracking-widest text-[#107A65] mb-3">HIDI journal</p>
      <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight font-display text-[#0F2934] leading-tight mb-6">
        {article.h1}
      </h1>
      {html ? (
        <article className="max-w-3xl" dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <p className="text-gray-600">{article.description}</p>
      )}
      <FaqBlock items={article.faqs} />
      <WaitlistCta label="Turn this advice into a corridor-specific blueprint and a mock interview with someone who already got hired." />
      <RelatedLinks title="Related blueprints" items={relatedPlaybooks} />
      <RelatedLinks title="Keep reading" items={relatedArticles} />
    </SeoPageLayout>
  );
}
