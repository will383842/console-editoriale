/** L'image appartient à une version, comme le texte (lot 12). */
import { describe, expect, it } from 'vitest';
import {
  aEteindreALaRestauration, construireExport, construireExportDuSite, modifierTexte, modifierVersion, revenirA, validerVersion,
  versionEnAttente, versionValidee,
} from '../src/index';
import { MAINTENANT, allumee, codes, fiche, geler, reussi, version } from './aides';

const QUI = 'Camille Exemple';
const A = 'a'.repeat(64);
const B = 'b'.repeat(64);
const avecImage = () => allumee({ versions: [version({ image: A })] });

describe('l’image et les versions', () => {
  it('changer l’image crée une version en attente, sans toucher à la validée', () => {
    const f = geler(avecImage());
    const g = reussi(modifierVersion(f, { image: B }, QUI, MAINTENANT));
    expect(versionEnAttente(g)).toMatchObject({ numero: 2, textePublic: 'Texte validé.', image: B, valideeLe: null });
    expect(versionValidee(g)?.image).toBe(A);
    expect(g.allumee).toBe(true);
  });

  it('retirer l’image crée une version en attente sans image', () => {
    const g = reussi(modifierVersion(avecImage(), { image: null }, QUI, MAINTENANT));
    expect(versionEnAttente(g)?.numero).toBe(2);
    expect(versionEnAttente(g)?.image ?? null).toBeNull();
    expect(versionValidee(g)?.image).toBe(A);
  });

  it('la même image ne crée pas de version, absent vaut null', () => {
    expect(reussi(modifierVersion(avecImage(), { image: A }, QUI, MAINTENANT)).versions).toHaveLength(1);
    expect(reussi(modifierVersion(fiche(), { image: null }, QUI, MAINTENANT)).versions).toHaveLength(1);
  });

  it('changer le texte garde l’image', () => {
    const g = reussi(modifierTexte(avecImage(), 'Autres mots.', QUI, MAINTENANT));
    expect(versionEnAttente(g)).toMatchObject({ textePublic: 'Autres mots.', image: A });
  });

  it('texte et image changés ensemble ne font qu’une version', () => {
    const g = reussi(modifierVersion(avecImage(), { textePublic: 'Autres mots.', image: B }, QUI, MAINTENANT));
    expect(g.versions).toHaveLength(2);
    expect(versionEnAttente(g)).toMatchObject({ textePublic: 'Autres mots.', image: B });
  });

  it('une image seule, sans texte, fait une version que l’on peut valider', () => {
    const g = reussi(modifierVersion(fiche({ type: 'photo', versions: [] }), { image: A }, QUI, MAINTENANT));
    expect(versionEnAttente(g)).toMatchObject({ numero: 1, textePublic: '', image: A });
    const h = reussi(validerVersion(g, 1, 'proprietaire', QUI, MAINTENANT));
    expect(versionValidee(h)?.image).toBe(A);
  });

  it('une fiche archivée ne change plus d’image', () => {
    const f = fiche({ archiveeLe: MAINTENANT });
    expect(codes(modifierVersion(f, { image: A }, QUI, MAINTENANT))).toEqual(['archivee']);
  });

  it('revenir en arrière reprend l’image de l’ancienne version', () => {
    const f = fiche({ versions: [version({ image: A }), version({ numero: 2, image: B })] });
    const g = reussi(revenirA(f, 1, QUI, MAINTENANT));
    expect(versionEnAttente(g)).toMatchObject({ numero: 3, image: A });
    const sans = fiche({ versions: [version(), version({ numero: 2, image: B })] });
    expect(versionEnAttente(reussi(revenirA(sans, 1, QUI, MAINTENANT)))?.image ?? null).toBeNull();
  });

  it('valider fige le texte et l’image ensemble', () => {
    const g = reussi(modifierVersion(avecImage(), { image: B }, QUI, MAINTENANT));
    const h = reussi(validerVersion(g, 2, 'proprietaire', QUI, MAINTENANT));
    expect(versionValidee(h)).toMatchObject({ numero: 2, textePublic: 'Texte validé.', image: B });
  });

  it('l’export public ne montre ni image ni empreinte', () => {
    const sortie = construireExport([avecImage()], MAINTENANT);
    expect(sortie.elements).toHaveLength(1);
    expect(JSON.stringify(sortie)).not.toContain(A);
    expect(JSON.stringify(sortie)).not.toContain('image');
  });

  it('une image seule, sans texte, ne va pas au site, mais les écrans la montrent encore', () => {
    const seule = allumee({ numero: 'PHO-01', versions: [version({ image: A, textePublic: ' ' })] });
    expect(construireExportDuSite([seule, avecImage()], MAINTENANT).elements.map((e) => e.numero)).toEqual(['A-01']);
    expect(construireExport([seule], MAINTENANT).elements).toHaveLength(1);
    const vide = allumee({ versions: [version({ textePublic: '' })] });
    expect(construireExportDuSite([vide], MAINTENANT).elements).toHaveLength(1);
  });

  it('restaurer éteint une fiche dont l’image validée diffère', () => {
    const copie = allumee({ versions: [version({ image: B })] });
    expect(aEteindreALaRestauration([avecImage()], [copie], MAINTENANT).map((f) => f.numero)).toEqual(['A-01']);
    expect(aEteindreALaRestauration([avecImage()], [avecImage()], MAINTENANT)).toEqual([]);
  });
});
