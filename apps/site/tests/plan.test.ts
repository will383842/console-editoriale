import type { ElementPublic } from '@console/noyau';
import { describe, expect, it } from 'vitest';
import { lireReglages } from '../src/lib/reglages.ts';
import { construirePlan } from '../src/lib/plan.ts';

const el = (numero: string, type: string, plus: Partial<ElementPublic> = {}): ElementPublic => ({
  numero, type, titre: `Titre ${numero}`, texte: 'Texte fictif.', date: null, lien: null, auteur: null,
  publics: [], supports: [], ...plus,
});
const rien = lireReglages({});
const chemins = (elements: ElementPublic[], reglages = rien) => construirePlan(elements, reglages).pages.map((p) => p.chemin);

describe('plan du site', () => {
  it('sans contenu : la seule page « en préparation »', () => {
    const plan = construirePlan([], lireReglages({ CONTACT_ADRESSE: 'contact@exemple.test' }));
    expect(plan.enPreparation).toBe(true);
    expect(plan.pages.map((p) => p.chemin)).toEqual(['/']);
  });

  it('une page sans contenu n’existe pas', () => {
    expect(chemins([el('A', 'conviction')])).toEqual(['/', '/parcours/']);
    expect(chemins([el('A', 'vidéo')])).toEqual(['/', '/presse/']);
    expect(chemins([el('A', 'conférence')])).toEqual(['/', '/prises-de-parole/']);
    expect(chemins([el('A-01', 'article de blog')])).toEqual(['/', '/articles/', '/articles/a-01/']);
  });

  it('reconnaît les types écrits de plusieurs façons', () => {
    for (const type of ['article de presse', 'article_de_presse', 'Article-de-Presse', 'presse', 'VIDEO', 'interview', 'podcast']) {
      expect(chemins([el('A', type)])).toContain('/presse/');
    }
  });

  it('un type ajouté dans la console reste visible, à l’accueil', () => {
    const plan = construirePlan([el('A', 'exposition')], rien);
    expect(plan.pages[0]!.blocs.map((b) => b.cle)).toEqual(['autres']);
  });

  it('un bloc vide n’existe pas', () => {
    for (const page of construirePlan([el('A', 'chiffre')], rien).pages) {
      for (const bloc of page.blocs) expect(bloc.elements.length).toBeGreaterThan(0);
    }
  });

  it('contact et mentions légales seulement si la variable est fournie', () => {
    const reglages = lireReglages({ CONTACT_ADRESSE: 'contact@exemple.test', MENTIONS_LEGALES: 'Éditrice fictive.' });
    expect(chemins([el('A', 'chiffre')], reglages)).toEqual(expect.arrayContaining(['/contact/', '/mentions-legales/']));
    expect(chemins([el('A', 'chiffre')])).not.toContain('/contact/');
  });

  it('en préparation, les mentions légales restent', () => {
    expect(chemins([], lireReglages({ MENTIONS_LEGALES: 'Texte.' }))).toEqual(['/', '/mentions-legales/']);
  });

  it('une page par public qui a du contenu, hors du sitemap', () => {
    const plan = construirePlan([el('A', 'chiffre', { publics: ['grand_public'] })], rien);
    expect(plan.publics.map((p) => p.chemin)).toEqual(['/pour/grand-public/']);
    expect(plan.pages.find((p) => p.chemin === '/pour/grand-public/')?.horsIndex).toBe(true);
  });

  it('des adresses sûres et uniques pour les articles', () => {
    const trouves = chemins([el('../..', 'article de blog'), el('A 1', 'article de blog'), el('a-1', 'article de blog')]);
    expect(trouves.filter((c) => c.startsWith('/articles/') && c !== '/articles/')).toEqual([
      '/articles/article/', '/articles/a-1/', '/articles/a-1-2/',
    ]);
  });
});
