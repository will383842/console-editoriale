import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { lireElements } from '../src/lib/contenu.ts';

const essai = (nom: string) => fileURLToPath(new URL(`../essais/donnees/${nom}.json`, import.meta.url));
const dossier = mkdtempSync(join(tmpdir(), 'site-'));
const fichier = (nom: string, texte: string) => {
  const chemin = join(dossier, nom);
  writeFileSync(chemin, texte);
  return chemin;
};

describe('lecture de l’export', () => {
  it.each([
    ['variable absente', undefined],
    ['variable vide', ''],
    ['fichier absent', join(dossier, 'absent.json')],
    ['fichier vide', fichier('rien.json', '')],
    ['export vide', essai('vide')],
  ])('%s : aucun contenu, aucune erreur', (_nom, chemin) => {
    expect(lireElements(chemin)).toEqual([]);
  });

  it.each([
    ['un dossier', dossier, 'illisible'],
    ['pas du JSON', fichier('casse.json', '{'), 'pas du JSON'],
    ['mauvais format', fichier('autre.json', '{"a":1}'), 'export invalide'],
    ['export hostile', essai('hostile'), 'export invalide'],
  ])('%s : la construction s’arrête avec un message clair', (_nom, chemin, raison) => {
    expect(() => lireElements(chemin)).toThrow(raison);
    expect(() => lireElements(chemin)).toThrow('Construction arrêtée');
  });

  it('le message ne recopie pas les valeurs du fichier', () => {
    expect(() => lireElements(essai('hostile'))).toThrow(expect.objectContaining({
      message: expect.not.stringContaining('SECRET-RESERVE'),
    }));
  });

  it('lit une fiche, puis 60', () => {
    expect(lireElements(essai('une'))).toHaveLength(1);
    expect(lireElements(essai('complet'))).toHaveLength(60);
  });
});
