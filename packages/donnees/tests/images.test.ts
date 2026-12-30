/** Les images dans l'export complet et à l'import (lot 12). Les octets ici sont inventés. */
import { describe, expect, it } from 'vitest';
import { ecrireExportComplet, imagesDuFichier, lireExportComplet, preparerImport } from '../src';
import { MAINTENANT, donnees, fiche, octets, texteDe, version } from './aides';

const A = 'a'.repeat(64);
const B = 'b'.repeat(64);
const image = { empreinte: A, octets: new Uint8Array([1, 2, 3, 250]) };
const avecImage = fiche({ versions: [version({ image: A })] });
const options = { maintenant: MAINTENANT, auteur: 'camille' };
const vide = { fiches: [], types: donnees().types };

describe('export complet avec images', () => {
  it('écrit les octets en base64 et les relit à l’identique', () => {
    const fichier = ecrireExportComplet(donnees({ fiches: [avecImage], images: [image] }));
    expect(JSON.parse(texteDe(fichier)).images).toEqual([{ empreinte: A, octets: 'AQID+g==' }]);
    const lu = lireExportComplet(fichier);
    expect(lu.ok && lu.valeur.images).toEqual([image]);
    expect(lu.ok && lu.valeur.fiches[0]!.versions[0]!.image).toBe(A);
  });

  it('sans image, la clé n’est pas écrite, et un ancien fichier reste lu', () => {
    const fichier = ecrireExportComplet(donnees({ fiches: [fiche({ versions: [version()] })], images: [] }));
    expect(texteDe(fichier)).not.toContain('image');
    const lu = lireExportComplet(fichier);
    expect(lu.ok && lu.valeur.images).toBeUndefined();
  });

  it('refuse une empreinte citée mais absente, à la lecture comme à l’écriture', () => {
    expect(() => ecrireExportComplet(donnees({ fiches: [avecImage] }))).toThrow('Image absente');
    const entier = JSON.parse(texteDe(ecrireExportComplet(donnees({ fiches: [avecImage], images: [image] }))));
    delete entier.images;
    const apercu = preparerImport(octets(JSON.stringify(entier)), vide, options).apercu;
    expect(apercu.erreurs).toEqual([{ endroit: 'fiches[0].versions[0].image', message: 'Image absente du fichier.' }]);
    expect(apercu.nouvelles).toEqual([]);
  });

  it('refuse une empreinte mal formée ou en double, et des octets qui ne sont pas du base64', () => {
    const entier = JSON.parse(texteDe(ecrireExportComplet(donnees({ fiches: [avecImage], images: [image] }))));
    for (const images of [[{ empreinte: A, octets: '***' }], [{ empreinte: 'x', octets: 'AA==' }], [...entier.images, ...entier.images]]) {
      expect(lireExportComplet(octets(JSON.stringify({ ...entier, images }))).ok).toBe(false);
    }
  });
});

describe('import avec images', () => {
  const fichier = ecrireExportComplet(donnees({ fiches: [avecImage], images: [image] }));

  it('donne les images du fichier, et fait pointer les versions vers la nouvelle empreinte', () => {
    expect(imagesDuFichier(fichier)).toEqual([image]);
    const prepare = preparerImport(fichier, vide, { ...options, images: new Map([[A, { empreinte: B }]]) });
    expect(prepare.fiches[0]!.fiche.versions[0]!.image).toBe(B);
    expect(prepare.images).toEqual([B]);
    expect(prepare.apercu.images).toBe(1);
    expect(prepare.fiches[0]!.fiche.allumee).toBe(false);
  });

  it('une image refusée écarte sa fiche, avec la raison', () => {
    const prepare = preparerImport(fichier, vide, { ...options, images: new Map([[A, { erreur: 'Image abîmée.' }]]) });
    expect(prepare.fiches).toEqual([]);
    expect(prepare.apercu.erreurs).toEqual([{ endroit: 'fiches[0].versions[0].image', message: 'Image abîmée.' }]);
  });

  it('la même fiche déjà là est identique ; une image différente est une différence', () => {
    const existant = { fiches: [avecImage], types: vide.types };
    expect(preparerImport(fichier, existant, options).apercu.presentes[0]!.differences).toEqual([]);
    const autre = preparerImport(fichier, existant, { ...options, images: new Map([[A, { empreinte: B }]]) });
    expect(autre.apercu.presentes[0]!.differences.map((d) => d.champ)).toEqual(['versions']);
  });

  it('un tableau, qui ignore les images, garde celle de la fiche', () => {
    const existant = { fiches: [avecImage], types: vide.types };
    const meme = octets('numero;texte_public\nA-01;Camille Exemple dirige un atelier fictif.\n');
    expect(preparerImport(meme, existant, options).apercu.presentes[0]!.differences).toEqual([]);
    const autre = octets('numero;texte_public\nA-01;D’autres mots.\n');
    const prepare = preparerImport(autre, existant, { ...options, remplacer: ['A-01'] });
    expect(prepare.fiches[0]!.fiche.versions.at(-1)).toMatchObject({ textePublic: 'D’autres mots.', image: A });
  });
});
