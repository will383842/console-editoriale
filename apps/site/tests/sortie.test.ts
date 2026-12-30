import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { lireSite } from '../src/lib/site.ts';
import { fichiersReferencement, sansScripts } from '../src/lib/sortie.ts';

const complet = fileURLToPath(new URL('../essais/donnees/complet.json', import.meta.url));
const env = { EXPORT_PUBLIC: complet, SITE_INDEXABLE: 'oui', SITE_URL: 'https://exemple.test', NOM_AFFICHE: 'Camille Exemple' };

describe('sortie', () => {
  it('retire les scripts et garde les données structurées', () => {
    const html = '<link rel="preload" as="script" href="/a.js"/><link rel="stylesheet" href="/a.css"/><script src="/a.js" async=""></script><script>self.x="\\u003c"</script><script type="application/ld+json">{}</script><p>&lt;script&gt;</p>';
    expect(sansScripts(html)).toBe('<link rel="stylesheet" href="/a.css"/><script type="application/ld+json">{}</script><p>&lt;script&gt;</p>');
  });

  it('ni sitemap ni robots sans indexation', () => {
    expect(fichiersReferencement(lireSite({ ...env, SITE_INDEXABLE: 'non' }))).toEqual({});
    expect(fichiersReferencement(lireSite({ ...env, EXPORT_PUBLIC: '' }))).toEqual({});
  });

  it('le sitemap liste les pages réelles, sans les entrées par public', () => {
    const { 'sitemap.xml': plan, 'robots.txt': robots } = fichiersReferencement(lireSite(env));
    expect(plan).toContain('<loc>https://exemple.test/presse/</loc>');
    expect(plan).not.toContain('/pour/');
    expect(plan).not.toContain('/contact/');
    expect(robots).toContain('Sitemap: https://exemple.test/sitemap.xml');
  });
});
