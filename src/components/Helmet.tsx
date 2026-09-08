import React, { useEffect } from "react";
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_ORIGIN } from "../seo/origin";

export interface HelmetProps {
  title?: string;
  description?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  canonicalUrl?: string;
  ogType?: string;
  robots?: string;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
  children?: React.ReactNode;
}

function setMetaTag(attributeName: string, attributeValue: string, contentValue: string) {
  let element = document.querySelector(`meta[${attributeName}="${attributeValue}"]`);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attributeName, attributeValue);
    document.head.appendChild(element);
  }
  element.setAttribute("content", contentValue);
}

function setLinkTag(relValue: string, hrefValue: string) {
  let element = document.querySelector(`link[rel="${relValue}"]`);
  if (!element) {
    element = document.createElement("link");
    element.setAttribute("rel", relValue);
    document.head.appendChild(element);
  }
  element.setAttribute("href", hrefValue);
}

export function Helmet({
  title,
  description,
  ogTitle,
  ogDescription,
  ogImage = DEFAULT_OG_IMAGE,
  canonicalUrl,
  ogType = "website",
  robots,
  jsonLd,
  children,
}: HelmetProps) {
  const resolvedCanonical =
    canonicalUrl ||
    (typeof window !== "undefined"
      ? `${SITE_ORIGIN}${window.location.pathname.replace(/\/$/, "") || "/"}`.replace(
          `${SITE_ORIGIN}//`,
          `${SITE_ORIGIN}/`
        )
      : undefined);

  useEffect(() => {
    if (typeof document === "undefined") return;

    if (title) document.title = title;
    if (description) setMetaTag("name", "description", description);
    if (robots) setMetaTag("name", "robots", robots);

    setMetaTag("property", "og:title", ogTitle || title || SITE_NAME);
    setMetaTag("property", "og:description", ogDescription || description || "");
    setMetaTag("property", "og:image", ogImage);
    if (resolvedCanonical) setMetaTag("property", "og:url", resolvedCanonical);
    setMetaTag("property", "og:type", ogType);

    setMetaTag("property", "twitter:card", "summary_large_image");
    setMetaTag("property", "twitter:title", ogTitle || title || SITE_NAME);
    setMetaTag("property", "twitter:description", ogDescription || description || "");
    setMetaTag("property", "twitter:image", ogImage);
    if (resolvedCanonical) setMetaTag("property", "twitter:url", resolvedCanonical);

    if (resolvedCanonical) setLinkTag("canonical", resolvedCanonical);

    const existing = document.getElementById("hidi-jsonld");
    if (jsonLd) {
      const node = existing || document.createElement("script");
      node.id = "hidi-jsonld";
      node.setAttribute("type", "application/ld+json");
      node.textContent = JSON.stringify(jsonLd);
      if (!existing) document.head.appendChild(node);
    }
  }, [
    title,
    description,
    ogTitle,
    ogDescription,
    ogImage,
    resolvedCanonical,
    ogType,
    robots,
    jsonLd,
  ]);

  const jsonLdPayload = jsonLd ? JSON.stringify(jsonLd) : null;

  return (
    <>
      {title && <title>{title}</title>}
      {description && <meta name="description" content={description} />}
      {robots && <meta name="robots" content={robots} />}

      <meta property="og:title" content={ogTitle || title || SITE_NAME} />
      <meta property="og:description" content={ogDescription || description || ""} />
      <meta property="og:image" content={ogImage} />
      {resolvedCanonical && <meta property="og:url" content={resolvedCanonical} />}
      <meta property="og:type" content={ogType} />

      <meta property="twitter:card" content="summary_large_image" />
      <meta property="twitter:title" content={ogTitle || title || SITE_NAME} />
      <meta property="twitter:description" content={ogDescription || description || ""} />
      <meta property="twitter:image" content={ogImage} />

      {resolvedCanonical && <link rel="canonical" href={resolvedCanonical} />}
      {jsonLdPayload && (
        <script type="application/ld+json" id="hidi-jsonld">
          {jsonLdPayload}
        </script>
      )}
      {children}
    </>
  );
}
