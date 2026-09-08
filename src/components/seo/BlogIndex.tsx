import { ARTICLES } from "../../seo/articles";
import { SeoPageLayout } from "./SeoPageLayout";

export function BlogIndex() {
  return (
    <SeoPageLayout
      breadcrumbs={[
        { label: "Home", href: "/" },
        { label: "Blog", href: "/blog" },
      ]}
    >
      <p className="text-xs font-bold uppercase tracking-widest text-[#107A65] mb-3">HIDI journal</p>
      <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight font-display text-[#0F2934] leading-tight mb-4">
        HIDI journal: insider career advice that maps to real blueprints
      </h1>
      <p className="text-base sm:text-lg text-gray-600 leading-relaxed max-w-3xl mb-10">
        Niche-wedge guides on referrals, career-change resumes, and mock interviews — each one links into a
        HIDI playbook instead of competing with generic “resume examples” pages.
      </p>
      <div className="space-y-4">
        {ARTICLES.map((article) => (
          <a
            key={article.slug}
            href={`/blog/${article.slug}`}
            className="block rounded-2xl border border-gray-200 bg-white p-6 hover:border-[#107A65]/40 transition-colors"
          >
            <h2 className="text-lg font-semibold text-[#0F2934] mb-2">{article.h1}</h2>
            <p className="text-sm text-gray-600 leading-relaxed">{article.description}</p>
          </a>
        ))}
      </div>
    </SeoPageLayout>
  );
}
