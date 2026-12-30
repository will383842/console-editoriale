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

describe('accueil', () => {
  const beaucoup = (type: string, n = 12) => Array.from({ length: n }, (_, i) => el(`${type}-${i}`, type));
  const accueil = (elements: ElementPublic[]) => construirePlan(elements, rien).pages[0]!;
  const types = [
    'conviction', 'chiffre', 'histoire', 'article de blog', 'article de presse', 'interview', 'podcast',
    'vidéo', 'conférence', 'témoignage', 'preuve', 'photo', 'exposition',
  ];

  it('montre au plus trois éléments par rubrique, avec un lien vers la page complète', () => {
    const plan = construirePlan(types.flatMap((t) => beaucoup(t)), rien);
    const chemins = plan.pages.map((p) => p.chemin);
    for (const bloc of plan.pages[0]!.blocs) {
      expect(bloc.elements.length, bloc.cle).toBeLessThanOrEqual(3);
      expect(chemins, bloc.cle).toContain(bloc.suite);
    }
  });

  it('réunit la presse, les interviews, les podcasts et les vidéos : les trois plus récents', () => {
    const page = accueil([
      el('vieux', 'article de presse', { date: '2020-01-01' }), el('a', 'podcast', { date: '2026-03-01' }),
      el('b', 'vidéo', { date: '2026-02-01' }), el('c', 'interview', { date: '2026-01-01' }),
    ]);
    expect(page.blocs.map((b) => b.cle)).toEqual(['presse']);
    expect(page.blocs[0]!.elements.map((e) => e.numero)).toEqual(['a', 'b', 'c']);
  });

  it('un type ajouté dans la console a sa page complète', () => {
    expect(chemins(beaucoup('exposition'))).toEqual(['/', '/decouvrir/']);
  });

  it('la phrase forte est une conviction courte, jamais répétée plus bas', () => {
    const page = accueil([el('A', 'conviction', { texte: 'Une phrase fictive.' }), el('B', 'conviction')]);
    expect(page.vedette?.phrase).toBe('Une phrase fictive.');
    expect(page.blocs.flatMap((b) => b.elements.map((e) => e.numero))).toEqual(['B']);
  });

  it('une conviction longue donne son titre, jamais un texte coupé', () => {
    const texte = 'mot '.repeat(200);
    expect(accueil([el('A', 'conviction', { texte, titre: 'Titre fictif' })]).vedette?.phrase).toBe('Titre fictif');
    expect(accueil([el('A', 'conviction', { texte, titre: null })]).vedette).toBeUndefined();
  });

  it('sans conviction, aucune phrase n’est inventée', () => {
    expect(accueil([el('A', 'chiffre')]).vedette).toBeUndefined();
    expect(accueil([]).vedette).toBeUndefined();
  });
});
