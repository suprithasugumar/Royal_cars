import { useEffect } from 'react';

export interface DocumentMetaOptions {
  title: string;
  description: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  ogType?: 'website' | 'product';
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
  enabled?: boolean;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function useDocumentMeta({
  title,
  description,
  ogTitle,
  ogDescription,
  ogImage,
  ogType = 'website',
  jsonLd,
  enabled = true,
}: DocumentMetaOptions) {
  useEffect(() => {
    if (!enabled) return;
    document.title = title;
    upsertMeta('name', 'description', description);
    upsertMeta('property', 'og:title', ogTitle ?? title);
    upsertMeta('property', 'og:description', ogDescription ?? description);
    upsertMeta('property', 'og:type', ogType);
    if (ogImage) {
      upsertMeta('property', 'og:image', ogImage);
    }

    const scriptId = 'rc-jsonld';
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (jsonLd) {
      if (!script) {
        script = document.createElement('script');
        script.id = scriptId;
        script.type = 'application/ld+json';
        document.head.appendChild(script);
      }
      script.textContent = JSON.stringify(jsonLd);
    } else if (script) {
      script.remove();
    }
  }, [title, description, ogTitle, ogDescription, ogImage, ogType, jsonLd, enabled]);
}
