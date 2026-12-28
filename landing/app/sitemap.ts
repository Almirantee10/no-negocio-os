import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/config';

// Somente páginas públicas do domínio principal (o CRM e o app ficam fora).
export default function sitemap(): MetadataRoute.Sitemap {
  const base = SITE.url.replace(/\/$/, '');
  return [
    { url: `${base}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/privacidade`, changeFrequency: 'yearly', priority: 0.3 },
    ...['politica-de-privacidade', 'termos-de-uso', 'cancelamento-e-reembolso', 'politica-de-cookies'].map((s) => ({ url: `${base}/${s}`, changeFrequency: 'yearly' as const, priority: 0.3 })),
  ];
}
