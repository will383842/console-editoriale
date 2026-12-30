/** Lot 5 : la bibliothèque reste rapide avec 5 000 fiches fictives, et cherche sans accents. */
import { afterAll, beforeAll, expect, it } from 'vitest';
import { contexte } from '../src/app/(prive)/fiches/regles';
import { compterEtiquettes, compterFiches, listerFiches, type Filtres } from '../src/serveur/fiches';
import { semer } from '../src/serveur/semences';
import { monde, type Monde } from './outils';

let m: Monde;
beforeAll(async () => {
  m = await monde();
  semer(m.base, 5000);
}, 120_000);
afterAll(() => m.detruire());

const mesurer = <T>(fn: () => T): [T, number] => {
  const debut = performance.now();
  const resultat = fn();
  return [resultat, performance.now() - debut];
};

it('liste, filtre, trie et pagine en moins d’une demi-seconde', () => {
  const cas: Filtres[] = [
    {}, { page: 200 }, { tri: 'titre' }, { tri: 'numero', page: 100 }, { recherche: 'atelier' },
    { type: 'video', statut: 'pret', public: 'medias', niveau: 'ouvert', etiquette: 'atelier' },
  ];
  for (const filtres of cas) {
    const [page, ms] = mesurer(() => listerFiches(m.lecture('assistant'), filtres));
    console.log(`${JSON.stringify(filtres)} : ${page.total} fiches, ${ms.toFixed(0)} ms`);
    expect(page.elements.length).toBeLessThanOrEqual(25);
    expect(ms).toBeLessThan(500);
  }
  const [, ms] = mesurer(() => compterEtiquettes(m.lecture('proprietaire')));
  console.log(`étiquettes : ${ms.toFixed(0)} ms`);
  expect(ms).toBeLessThan(500);
  const [, duree] = mesurer(() => compterFiches(m.lecture('proprietaire'), { recherche: 'atelier' }));
  expect(duree).toBeLessThan(500);
});

it('trouve « été à l’atelier » sans les accents', () => {
  expect(listerFiches(m.lecture('proprietaire'), { recherche: 'ETE atelier' }).total).toBeGreaterThan(0);
});

it('prépare les règles d’une fiche en moins de deux secondes', () => {
  const [ctx, ms] = mesurer(() => contexte(m.base.db, 'proprietaire', new Date().toISOString()));
  console.log(`règles : ${ctx.fiches.length} fiches, ${ms.toFixed(0)} ms`);
  expect(ms).toBeLessThan(2000);
});
