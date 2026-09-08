import { useLocation } from "react-router-dom";
import { Helmet } from "./Helmet";
import { resolveSeoForPath } from "../seo/catalog";
import { absoluteUrl } from "../seo/origin";

export function SeoManager() {
  const { pathname } = useLocation();
  const entry = resolveSeoForPath(pathname);

  return (
    <Helmet
      title={entry.title}
      description={entry.description}
      ogTitle={entry.title}
      ogDescription={entry.description}
      ogType={entry.ogType}
      robots={entry.robots}
      canonicalUrl={absoluteUrl(entry.path)}
      jsonLd={entry.jsonLd}
    />
  );
}
