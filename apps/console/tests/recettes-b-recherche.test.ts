/** Recettes B : « oeuvre » trouve « œuvre », et l'inverse, sans toucher à l'index. */
import { afterAll, beforeAll, expect, it } from 'vitest';
import { creerFiche, listerFiches } from '../src/serveur/fiches';
import { monde, type Monde } from './outils';

let m: Monde;
beforeAll(async () => {
  m = await monde();
  for (const titre of ['L’œuvre du cœur', 'Oeuvre tapée sans lien', 'Ex æquo']) {
    m.faire('proprietaire', (e) => creerFiche(e, { type: 'video', titre }));
  }
});
afterAll(() => m.detruire());

it.each([
  ['oeuvre', 2],
  ['ŒUVRE', 2],
  ['coeur oeuvre', 1],
  ['aequo', 1],
  ['oeuvre absente', 0],
])('« %s »', (recherche, total) => {
  expect(listerFiches(m.lecture('proprietaire'), { recherche }).total).toBe(total);
});
