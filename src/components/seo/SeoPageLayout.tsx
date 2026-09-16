import React from "react";
import { Header } from "../Header";
import { Footer } from "../Footer";

export function SeoPageLayout({
  children,
  breadcrumbs,
}: {
  children: React.ReactNode;
  breadcrumbs?: Array<{ label: string; href: string }>;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] font-sans text-[#0F2934]">
      <Header />
      <main className="flex-1 pt-24 pb-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto">
          {breadcrumbs && breadcrumbs.length > 0 && (
            <nav aria-label="Breadcrumb" className="mb-6 text-xs font-medium text-gray-500">
              <ol className="flex flex-wrap items-center gap-1.5">
                {breadcrumbs.map((crumb, index) => (
                  <li key={crumb.href} className="flex items-center gap-1.5">
                    {index > 0 && <span aria-hidden="true">/</span>}
                    {index === breadcrumbs.length - 1 ? (
                      <span className="text-gray-800">{crumb.label}</span>
                    ) : (
                      <a href={crumb.href} className="hover:text-[#107A65] hover:underline">
                        {crumb.label}
                      </a>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
          )}
          {children}
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function RelatedLinks({
  title,
  items,
}: {
  title: string;
  items: Array<{ href: string; label: string }>;
}) {
  if (items.length === 0) return null;
  return (
    <aside className="mt-12 pt-8 border-t border-gray-200">
      <h2 className="text-lg font-semibold font-display text-[#0F2934] mb-4">{title}</h2>
      <ul className="grid sm:grid-cols-2 gap-3">
        {items.map((item) => (
          <li key={item.href}>
            <a
              href={item.href}
              className="block rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-[#0F2934] hover:border-[#107A65]/40 hover:text-[#107A65] transition-colors"
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </aside>
  );
}

export function FaqBlock({ items }: { items: Array<{ q: string; a: string }> }) {
  if (items.length === 0) return null;
  return (
    <section className="mt-12 space-y-4">
      <h2 className="text-2xl font-semibold font-display text-[#0F2934]">FAQ</h2>
      {items.map((item) => (
        <div key={item.q} className="rounded-xl border border-gray-200 bg-white p-5">
          <h3 className="text-sm font-bold text-gray-900 mb-2">{item.q}</h3>
          <p className="text-sm text-gray-600 leading-relaxed">{item.a}</p>
        </div>
      ))}
    </section>
  );
}

export function SignupCta({ label }: { label: string }) {
  return (
    <div className="mt-10 rounded-2xl bg-[#0F2934] text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <p className="text-sm leading-relaxed text-white/80 max-w-xl">{label}</p>
      <a
        href="/signup?role=seeker"
        className="shrink-0 inline-flex justify-center px-5 py-2.5 rounded-xl bg-[#107A65] hover:bg-[#0e6b58] text-white text-xs font-bold uppercase tracking-wider"
      >
        Create free account
      </a>
    </div>
  );
}
