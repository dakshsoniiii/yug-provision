import { useEffect } from 'react';

export function updateSeoMeta({ title, description, keywords }) {
  if (title) {
    document.title = title;
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', title);
  }
  if (description) {
    const desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute('content', description);
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', description);
  }
  if (keywords) {
    const kw = document.querySelector('meta[name="keywords"]');
    if (kw) kw.setAttribute('content', keywords);
  }
}

export function useSeoMeta(meta) {
  useEffect(() => {
    updateSeoMeta(meta);
  }, [meta.title, meta.description, meta.keywords]);
}
