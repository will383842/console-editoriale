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
    ['un dossier', dossier],
    ['pas du JSON', fichier('casse.json', '{')],
    ['mauvais format', fichier('autre.json', '{"a":1}')],
    ['export vide', essai('vide')],
    ['export hostile', essai('hostile')],
  ])('%s : aucun contenu, aucune erreur', (_nom, chemin) => {
    expect(lireElements(chemin)).toEqual([]);
  });

  it('lit une fiche, puis 60', () => {
    expect(lireElements(essai('une'))).toHaveLength(1);
    expect(lireElements(essai('complet'))).toHaveLength(60);
  });
});
