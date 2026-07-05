import React, { useEffect } from 'react';

export interface HelmetProps {
  title?: string;
  description?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  canonicalUrl?: string;
  ogType?: string;
  children?: React.ReactNode;
}

export function Helmet({
  title,
  description,
  ogTitle,
  ogDescription,
  ogImage = 'https://ais-pre-55hy3oyf5mq75hzukhkto3-5627450973.europe-west2.run.app/assets/images/hidi_hero_bg_new_png_1781875906673.jpg',
  canonicalUrl,
  ogType = 'website',
  children
}: HelmetProps) {
  
  const currentUrl = canonicalUrl || typeof window !== 'undefined' ? window.location.href : '';

  useEffect(() => {
    if (typeof document === 'undefined') return;

    // 1. Dynamic Title fallback
    if (title) {
      document.title = title;
    }

    // Helper to find or create a meta tag
    const setMetaTag = (attributeName: string, attributeValue: string, contentValue: string) => {
      let element = document.querySelector(`meta[${attributeName}="${attributeValue}"]`);
      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(attributeName, attributeValue);
        document.head.appendChild(element);
      }
      element.setAttribute('content', contentValue);
    };

    // Helper to find or create link tag
    const setLinkTag = (relValue: string, hrefValue: string) => {
      let element = document.querySelector(`link[rel="${relValue}"]`);
      if (!element) {
        element = document.createElement('link');
        element.setAttribute('rel', relValue);
        document.head.appendChild(element);
      }
      element.setAttribute('href', hrefValue);
    };

    // 2. Set description meta
    if (description) {
      setMetaTag('name', 'description', description);
    }

    // 3. Set Open Graph tags
    setMetaTag('property', 'og:title', ogTitle || title || 'HIDI Marketplace');
    setMetaTag('property', 'og:description', ogDescription || description || '');
    setMetaTag('property', 'og:image', ogImage);
    setMetaTag('property', 'og:url', currentUrl);
    setMetaTag('property', 'og:type', ogType);

    // 4. Set Twitter Card tags
    setMetaTag('property', 'twitter:title', ogTitle || title || 'HIDI Marketplace');
    setMetaTag('property', 'twitter:description', ogDescription || description || '');
    setMetaTag('property', 'twitter:image', ogImage);

    // 5. Set Canonical URL
    if (currentUrl) {
      setLinkTag('canonical', currentUrl);
    }
  }, [title, description, ogTitle, ogDescription, ogImage, currentUrl, ogType]);

  // Render React 19's native hoisted elements for server-side/build-time rendering support
  return (
    <>
      {title && <title>{title}</title>}
      {description && <meta name="description" content={description} />}
      
      <meta property="og:title" content={ogTitle || title || 'HIDI Marketplace'} />
      <meta property="og:description" content={ogDescription || description || ''} />
      <meta property="og:image" content={ogImage} />
      {currentUrl && <meta property="og:url" content={currentUrl} />}
      <meta property="og:type" content={ogType} />

      <meta property="twitter:card" content="summary_large_image" />
      <meta property="twitter:title" content={ogTitle || title || 'HIDI Marketplace'} />
      <meta property="twitter:description" content={ogDescription || description || ''} />
      <meta property="twitter:image" content={ogImage} />

      {currentUrl && <link rel="canonical" href={currentUrl} />}
      {children}
    </>
  );
}
