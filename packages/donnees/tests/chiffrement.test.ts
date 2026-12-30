import * as fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import { ErreurDonnees, LIMITES, MESSAGE_COPIE_ILLISIBLE, chiffrer, dechiffrer } from '../src';
import { octets, texteDe } from './aides';

const PHRASE = 'une phrase fictive assez longue';
const CLAIR = octets('Camille Exemple : contenu à protéger.');

let copie: Uint8Array;
beforeAll(async () => {
  copie = await chiffrer(CLAIR, PHRASE);
});

const refus = { ok: false, erreurs: [{ endroit: '', message: MESSAGE_COPIE_ILLISIBLE }] };
const changer = (position: number, valeur?: number) => {
  const abimee = Uint8Array.from(copie);
  abimee[position] = valeur ?? abimee[position]! ^ 1;
  return abimee;
};

describe('copie chiffrée', () => {
  it('se relit avec la bonne phrase', async () => {
    const lu = await dechiffrer(copie, PHRASE);
    expect(lu.ok && texteDe(lu.valeur)).toBe(texteDe(CLAIR));
  });

  it('accepte la même phrase tapée avec des accents décomposés', async () => {
    const c = await chiffrer(CLAIR, 'phrase très secrète'.normalize('NFC'));
    expect((await dechiffrer(c, 'phrase très secrète'.normalize('NFD'))).ok).toBe(true);
  });

  it('fait l’aller-retour sans perte (propriété)', async () => {
    await fc.assert(
      fc.asyncProperty(fc.uint8Array({ maxLength: 2000 }), async (clair) => {
        const lu = await dechiffrer(await chiffrer(clair, PHRASE), PHRASE);
        expect(lu.ok && [...lu.valeur]).toEqual([...clair]);
      }),
      { numRuns: 5 },
    );
  });

  it('écrit ses paramètres forts dans l’en-tête, sans le texte en clair', () => {
    expect(texteDe(copie.slice(0, 8))).toBe('CONSCOPI');
    expect([...copie.slice(8, 12)]).toEqual([1, 17, 8, 1]);
    expect(copie.length).toBe(40 + CLAIR.length + 16);
    expect(Buffer.from(copie).includes(Buffer.from('Camille'))).toBe(false);
  });

  it('tire un sel et un nonce neufs à chaque fois', async () => {
    const autre = await chiffrer(CLAIR, PHRASE);
    expect([...autre.slice(12, 28)]).not.toEqual([...copie.slice(12, 28)]);
    expect([...autre.slice(28, 40)]).not.toEqual([...copie.slice(28, 40)]);
  });

  it('refuse une phrase trop courte', async () => {
    await expect(chiffrer(CLAIR, 'court')).rejects.toThrow(ErreurDonnees);
  });

  it('donne le même message pour une mauvaise phrase', async () => {
    expect(await dechiffrer(copie, `${PHRASE}.`)).toEqual(refus);
    expect(await dechiffrer(copie, '')).toEqual(refus);
  });

  it.each([
    ['marque', 0],
    ['version', 8],
    ['coût', 9],
    ['r', 10],
    ['p', 11],
    ['sel', 12],
    ['nonce', 28],
    ['contenu', 40],
    ['sceau', -1],
  ])('détecte un octet changé : %s', async (_nom, position) => {
    expect(await dechiffrer(changer(position < 0 ? copie.length + position : position), PHRASE)).toEqual(refus);
  });

  it('détecte un fichier coupé, allongé ou quelconque', async () => {
    for (const abime of [copie.slice(0, 10), copie.slice(0, -1), new Uint8Array(), Uint8Array.from([...copie, 0]), CLAIR]) {
      expect(await dechiffrer(abime, PHRASE)).toEqual(refus);
    }
  });

  it.each([
    ['coût énorme', 9, 30],
    ['coût nul', 9, 0],
    ['coût trop faible', 9, 10],
    ['r énorme', 10, 255],
    ['r nul', 10, 0],
    ['p énorme', 11, 255],
    ['p nul', 11, 0],
  ])('refuse tout de suite des paramètres abusifs : %s', async (_nom, position, valeur) => {
    const debut = performance.now();
    expect(await dechiffrer(changer(position, valeur), PHRASE)).toEqual(refus);
    expect(performance.now() - debut).toBeLessThan(50);
  });

  it('borne la mémoire même quand chaque paramètre est permis', async () => {
    const abimee = changer(9, 18);
    abimee[10] = 16;
    expect(await dechiffrer(abimee, PHRASE)).toEqual(refus);
  });

  it('refuse un contenu trop gros', async () => {
    await expect(chiffrer(new Uint8Array(LIMITES.copie + 1), PHRASE)).rejects.toThrow(ErreurDonnees);
  });
});
