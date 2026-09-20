import React, { useEffect } from "react";
import {
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_ALT,
  DEFAULT_OG_IMAGE_HEIGHT,
  DEFAULT_OG_IMAGE_TYPE,
  DEFAULT_OG_IMAGE_WIDTH,
  SITE_NAME,
  SITE_ORIGIN,
} from "../seo/origin";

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
    setMetaTag("property", "og:image:secure_url", ogImage);
    setMetaTag("property", "og:image:type", DEFAULT_OG_IMAGE_TYPE);
    setMetaTag("property", "og:image:width", DEFAULT_OG_IMAGE_WIDTH);
    setMetaTag("property", "og:image:height", DEFAULT_OG_IMAGE_HEIGHT);
    setMetaTag("property", "og:image:alt", DEFAULT_OG_IMAGE_ALT);
    if (resolvedCanonical) setMetaTag("property", "og:url", resolvedCanonical);
    setMetaTag("property", "og:type", ogType);

    const twitterTitle = ogTitle || title || SITE_NAME;
    const twitterDescription = ogDescription || description || "";
    setMetaTag("name", "twitter:card", "summary_large_image");
    setMetaTag("property", "twitter:card", "summary_large_image");
    setMetaTag("name", "twitter:title", twitterTitle);
    setMetaTag("property", "twitter:title", twitterTitle);
    setMetaTag("name", "twitter:description", twitterDescription);
    setMetaTag("property", "twitter:description", twitterDescription);
    setMetaTag("name", "twitter:image", ogImage);
    setMetaTag("property", "twitter:image", ogImage);
    setMetaTag("name", "twitter:image:alt", DEFAULT_OG_IMAGE_ALT);
    setMetaTag("property", "twitter:image:alt", DEFAULT_OG_IMAGE_ALT);
    if (resolvedCanonical) {
      setMetaTag("name", "twitter:url", resolvedCanonical);
      setMetaTag("property", "twitter:url", resolvedCanonical);
    }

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
      <meta property="og:image:secure_url" content={ogImage} />
      <meta property="og:image:type" content={DEFAULT_OG_IMAGE_TYPE} />
      <meta property="og:image:width" content={DEFAULT_OG_IMAGE_WIDTH} />
      <meta property="og:image:height" content={DEFAULT_OG_IMAGE_HEIGHT} />
      <meta property="og:image:alt" content={DEFAULT_OG_IMAGE_ALT} />
      {resolvedCanonical && <meta property="og:url" content={resolvedCanonical} />}
      <meta property="og:type" content={ogType} />

      <meta name="twitter:card" content="summary_large_image" />
      <meta property="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={ogTitle || title || SITE_NAME} />
      <meta property="twitter:title" content={ogTitle || title || SITE_NAME} />
      <meta name="twitter:description" content={ogDescription || description || ""} />
      <meta property="twitter:description" content={ogDescription || description || ""} />
      <meta name="twitter:image" content={ogImage} />
      <meta property="twitter:image" content={ogImage} />
      <meta name="twitter:image:alt" content={DEFAULT_OG_IMAGE_ALT} />
      <meta property="twitter:image:alt" content={DEFAULT_OG_IMAGE_ALT} />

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
