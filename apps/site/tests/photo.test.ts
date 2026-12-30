import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { lirePhoto } from '../src/lib/photo.ts';

const dossier = mkdtempSync(join(tmpdir(), 'photo-'));
const fichier = (nom: string, octets: Buffer) => {
  const chemin = join(dossier, nom);
  writeFileSync(chemin, octets);
  return chemin;
};
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);

describe('photo de l’accueil', () => {
  it('sans réglage : rien', () => {
    expect(lirePhoto({}, null)).toBeNull();
    expect(lirePhoto({ PHOTO_ACCUEIL: '  ' }, null)).toBeNull();
  });

  it('donne un nom de fichier neutre et un texte de remplacement', () => {
    const chemin = fichier('Mon Portrait.JPEG', JPEG);
    expect(lirePhoto({ PHOTO_ACCUEIL: chemin }, 'Camille Exemple')).toEqual(
      { source: chemin, fichier: 'photo-accueil.jpg', description: 'Camille Exemple' });
    expect(lirePhoto({ PHOTO_ACCUEIL: fichier('a.png', PNG), PHOTO_ALT: 'Portrait fictif' }, null)?.description)
      .toBe('Portrait fictif');
  });

  it.each([
    ['fichier absent', join(dossier, 'absent.png')],
    ['adresse d’un autre site', 'https://exemple.test/a.png'],
    ['pas une image', fichier('faux.png', Buffer.from('<svg onload=x>'))],
    ['extension refusée', fichier('a.svg', PNG)],
    ['trop lourde', fichier('lourde.png', Buffer.concat([PNG, Buffer.alloc(1_000_001)]))],
  ])('%s : la construction s’arrête avec un message clair', (_nom, chemin) => {
    expect(() => lirePhoto({ PHOTO_ACCUEIL: chemin }, null)).toThrow('PHOTO_ACCUEIL');
  });
});
