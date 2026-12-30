import { describe, expect, it } from 'vitest';
import { modifierTexte, revenirA, validerVersion, versionEnAttente, versionValidee } from '../src/index';
import { MAINTENANT, allumee, codes, enAttente, fiche, geler, reussi, version } from './aides';

const QUI = 'Camille Exemple';

describe('versions', () => {
  it('la version validée est la dernière validée, quel que soit l’ordre du tableau', () => {
    const f = fiche({ versions: [enAttente(3), version({ numero: 2 }), version({ numero: 1 })] });
    expect(versionValidee(f)?.numero).toBe(2);
    expect(versionEnAttente(f)?.numero).toBe(3);
  });

  it('sans version validée, la dernière est en attente', () => {
    const f = fiche({ versions: [enAttente(1)] });
    expect(versionValidee(f)).toBeNull();
    expect(versionEnAttente(f)?.numero).toBe(1);
    expect(versionEnAttente(fiche())).toBeNull();
    expect(versionEnAttente(fiche({ versions: [] }))).toBeNull();
  });

  it('modifier le texte crée une version en attente et garde la validée', () => {
    const f = geler(allumee());
    const g = reussi(modifierTexte(f, 'Nouveau texte.', QUI, MAINTENANT));
    expect(versionEnAttente(g)).toEqual({
      numero: 2, textePublic: 'Nouveau texte.', creeeLe: MAINTENANT, creeePar: QUI, valideeLe: null, valideePar: null,
    });
    expect(versionValidee(g)?.textePublic).toBe('Texte validé.');
    expect(g.allumee).toBe(true);
    expect(f.versions).toHaveLength(1);
  });

  it('le même texte ne crée pas de version', () => {
    const f = fiche();
    expect(reussi(modifierTexte(f, 'Texte validé.', QUI, MAINTENANT)).versions).toHaveLength(1);
  });

  it('une fiche archivée ne change plus de texte', () => {
    const f = fiche({ archiveeLe: MAINTENANT });
    expect(codes(modifierTexte(f, 'x', QUI, MAINTENANT))).toEqual(['archivee']);
    expect(codes(revenirA(f, 1, QUI, MAINTENANT))).toEqual(['archivee']);
    expect(codes(validerVersion(f, 1, 'proprietaire', QUI, MAINTENANT))).toEqual(['archivee']);
  });

  it('valider fige la version affichée, sans rien allumer', () => {
    const f = geler(fiche({ versions: [enAttente(1)] }));
    const g = reussi(validerVersion(f, 1, 'proprietaire', QUI, MAINTENANT));
    expect(versionValidee(g)).toMatchObject({ numero: 1, valideeLe: MAINTENANT, valideePar: QUI });
    expect(g.allumee).toBe(false);
  });

  it('refuse de valider si le texte a changé entre-temps', () => {
    const f = fiche({ versions: [version(), enAttente(2), enAttente(3)] });
    expect(codes(validerVersion(f, 2, 'proprietaire', QUI, MAINTENANT))).toEqual(['mots_non_valides']);
    expect(codes(validerVersion(f, 9, 'proprietaire', QUI, MAINTENANT))).toEqual(['mots_non_valides']);
  });

  it('valider deux fois ne change pas la date de validation', () => {
    const g = reussi(validerVersion(fiche(), 1, 'proprietaire', QUI, MAINTENANT));
    expect(g.versions[0]?.valideeLe).toBe('2027-01-02T09:00:00.000Z');
  });

  it.each(['assistant', 'lecteur'] as const)('%s ne valide pas', (role) => {
    const f = fiche({ versions: [enAttente(1)] });
    expect(codes(validerVersion(f, 1, role, QUI, MAINTENANT))).toEqual(['role_insuffisant']);
  });

  it('revenir en arrière crée une nouvelle version à valider', () => {
    const f = geler(fiche({ versions: [version(), version({ numero: 2, textePublic: 'Deux.' })] }));
    const g = reussi(revenirA(f, 1, QUI, MAINTENANT));
    expect(versionEnAttente(g)).toMatchObject({ numero: 3, textePublic: 'Texte validé.', valideeLe: null });
    expect(versionValidee(g)?.numero).toBe(2);
  });

  it('revenir à une version inconnue est refusé', () => {
    expect(codes(revenirA(fiche(), 7, QUI, MAINTENANT))).toEqual(['mots_non_valides']);
  });
});
