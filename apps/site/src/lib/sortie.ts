import type { lireSite } from './site.ts';

/** Retire les scripts (sauf les données structurées) et leurs préchargements. */
export function sansScripts(html: string): string {
  return html
    .replace(/<script\b([^>]*)>[\s\S]*?<\/script>/g, (tout, attributs: string) =>
      attributs.includes('application/ld+json') ? tout : '')
    .replace(/<link\b[^>]*>/g, (lien) => (/rel="modulepreload"|as="script"/.test(lien) ? '' : lien));
}

const xml = (texte: string) =>
  texte.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function fichiersReferencement({ reglages, plan, indexable }: ReturnType<typeof lireSite>): Record<string, string> {
  if (!indexable) return {};
  const adresses = plan.pages
    .filter((p) => !p.horsIndex)
    .map((p) => `  <url><loc>${xml(reglages.url + p.chemin)}</loc></url>`);
  return {
    'sitemap.xml': `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${adresses.join('\n')}\n</urlset>\n`,
    'robots.txt': `User-agent: *\nAllow: /\n\nSitemap: ${reglages.url}/sitemap.xml\n`,
  };
}
