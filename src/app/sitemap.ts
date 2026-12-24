import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = 'https://darpana.cv';
  const routes = ['', '/products', '/shade-finder', '/allergen-guard', '/beauty-tips', '/makeup-suggester', '/offers', '/about', '/contact'];
  return routes.map((r) => ({
    url: `${base}${r}`,
    lastModified: new Date(),
    changeFrequency: r === '' || r === '/products' ? 'daily' : 'weekly',
    priority: r === '' ? 1 : 0.8,
  }));
}
