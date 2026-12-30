import { describe, expect, it } from 'vitest';
import {
  allumer, archiver, changerNiveau, dependantsAllumes, desarchiver, eteindre, NIVEAUX, peutChangerNiveau, statut, visiblePour, vuePour,
} from '../src/index';
import { MAINTENANT, allumee, codes, enAttente, fiche, geler, reussi, version } from './aides';

const owner = { role: 'proprietaire', maintenant: MAINTENANT } as const;

describe('statut', () => {
  it.each([
    ['reserve', fiche({ versions: [] })],
    ['a_valider', fiche({ versions: [enAttente(1)] })],
    ['a_valider', fiche({ versions: [version(), enAttente(2)] })],
    ['pret', fiche()],
    ['reserve', fiche({ niveau: 'jamais' })],
    ['allume', allumee({ versions: [version(), enAttente(2)] })],
    ['archive', fiche({ archiveeLe: MAINTENANT })],
  ] as const)('%s', (attendu, f) => {
    expect(statut(f)).toBe(attendu);
  });
});

describe('niveaux', () => {
  it('on change d’un cran à la fois, dans les deux sens', () => {
    NIVEAUX.forEach((de, i) => {
      NIVEAUX.forEach((vers, j) => {
        const r = peutChangerNiveau(fiche({ niveau: de }), vers, 'proprietaire');
        expect(r.ok, `${de} → ${vers}`).toBe(Math.abs(i - j) <= 1);
      });
    });
    expect(codes(peutChangerNiveau(fiche(), 'jamais', 'proprietaire'))).toEqual(['niveau_non_voisin']);
  });

  it.each(['assistant', 'lecteur'] as const)('%s ne change pas un niveau', (role) => {
    expect(codes(peutChangerNiveau(fiche(), 'eteint', role))).toEqual(['role_insuffisant']);
  });

  it('une fiche allumée ne passe pas à « plus tard » sans être éteinte', () => {
    expect(codes(peutChangerNiveau(allumee({ niveau: 'eteint' }), 'plus_tard', 'proprietaire'))).toEqual(['deja_allumee']);
    expect(peutChangerNiveau(fiche({ niveau: 'eteint' }), 'plus_tard', 'proprietaire').ok).toBe(true);
    // Allumée après double confirmation : garder son niveau, ou redescendre, reste permis.
    expect(peutChangerNiveau(allumee({ niveau: 'plus_tard' }), 'plus_tard', 'proprietaire').ok).toBe(true);
    expect(peutChangerNiveau(allumee({ niveau: 'plus_tard' }), 'eteint', 'proprietaire').ok).toBe(true);
  });

  it('une fiche allumée ne passe pas à « jamais » sans être éteinte', () => {
    const f = allumee({ niveau: 'plus_tard' });
    expect(codes(peutChangerNiveau(f, 'jamais', 'proprietaire'))).toEqual(['deja_allumee']);
  });

  it('une fiche archivée ne change plus de niveau', () => {
    expect(codes(peutChangerNiveau(fiche({ archiveeLe: MAINTENANT }), 'eteint', 'proprietaire'))).toEqual(['archivee']);
  });

  it('changer de niveau efface la première confirmation', () => {
    const f = geler(fiche({ niveau: 'plus_tard', premiereConfirmationLe: MAINTENANT }));
    expect(reussi(changerNiveau(f, 'eteint', 'proprietaire'))).toMatchObject({ niveau: 'eteint', premiereConfirmationLe: null });
    expect(reussi(changerNiveau(f, 'plus_tard', 'proprietaire')).premiereConfirmationLe).toBe(MAINTENANT);
    expect(codes(changerNiveau(f, 'ouvert', 'proprietaire'))).toEqual(['niveau_non_voisin']);
  });
});

describe('désarchiver', () => {
  it('rend la fiche éteinte, sans première confirmation, prête à refaire tout le parcours', () => {
    const f = geler(fiche({ archiveeLe: MAINTENANT, allumee: true, niveau: 'plus_tard', premiereConfirmationLe: MAINTENANT }));
    const r = reussi(desarchiver(f, { role: 'proprietaire' }));
    expect(r).toMatchObject({ archiveeLe: null, allumee: false, premiereConfirmationLe: null, niveau: 'plus_tard' });
    expect(codes(allumer(r, { role: 'proprietaire', maintenant: MAINTENANT, fiches: [r], dernierAllumage: null }))).toEqual(['premiere_confirmation']);
  });
  it('ne change rien à une fiche qui n’est pas archivée', () => {
    const f = geler(allumee());
    expect(reussi(desarchiver(f, { role: 'proprietaire' }))).toBe(f);
  });
  it.each(['assistant', 'lecteur'] as const)('%s ne désarchive pas', (role) => {
    expect(codes(desarchiver(fiche({ archiveeLe: MAINTENANT }), { role }))).toEqual(['role_insuffisant']);
  });
});

describe('éteindre', () => {
  it('est immédiat', () => {
    const f = geler(allumee({ premiereConfirmationLe: MAINTENANT }));
    expect(reussi(eteindre(f, owner))).toMatchObject({ allumee: false, eteinteLe: MAINTENANT, premiereConfirmationLe: null });
  });
  it('est toujours possible, même pour une fiche déjà éteinte ou de niveau « jamais »', () => {
    expect(eteindre(fiche(), owner).ok).toBe(true);
    expect(eteindre(allumee({ niveau: 'jamais' }), owner).ok).toBe(true);
    expect(reussi(eteindre(fiche(), owner)).eteinteLe).toBeNull();
  });
  it.each(['assistant', 'lecteur'] as const)('%s n’éteint pas', (role) => {
    expect(codes(eteindre(allumee(), { role, maintenant: MAINTENANT }))).toEqual(['role_insuffisant']);
  });
  it('n’éteint pas les fiches qui en dépendent', () => {
    const b = geler(allumee({ numero: 'B', dependances: ['A-01'] }));
    reussi(eteindre(allumee(), owner));
    expect(b.allumee).toBe(true);
  });
});

describe('archiver', () => {
  it('retire une fiche éteinte, sans rien supprimer', () => {
    const f = geler(fiche());
    const g = reussi(archiver(f, owner));
    expect(g.archiveeLe).toBe(MAINTENANT);
    expect(g.versions).toEqual(f.versions);
    expect(g.numero).toBe(f.numero);
  });
  it('est impossible si la fiche est allumée', () => {
    expect(codes(archiver(allumee(), owner))).toEqual(['deja_allumee']);
  });
  it('est réservé au propriétaire', () => {
    expect(codes(archiver(fiche(), { role: 'assistant', maintenant: MAINTENANT }))).toEqual(['role_insuffisant']);
  });
});

describe('fiches qui dépendent', () => {
  it('rend les allumées, en cascade, sans boucler', () => {
    const toutes = [
      allumee({ numero: 'A', dependances: ['C'] }),
      allumee({ numero: 'C', dependances: ['B'] }),
      allumee({ numero: 'B', dependances: ['A'] }),
      fiche({ numero: 'D', dependances: ['A'] }),
      allumee({ numero: 'E' }),
    ];
    expect(dependantsAllumes('A', toutes)).toEqual(['B', 'C']);
    expect(dependantsAllumes('E', toutes)).toEqual([]);
  });
});

describe('rôles et visibilité', () => {
  it('le propriétaire voit tout, le lecteur aucune fiche', () => {
    expect(visiblePour(fiche({ niveau: 'jamais' }), 'proprietaire')).toBe(true);
    expect(visiblePour(fiche(), 'lecteur')).toBe(false);
  });
  it('l’assistant ne voit pas « plus tard » ni « jamais », sauf fiche partagée', () => {
    expect(visiblePour(fiche({ niveau: 'ouvert' }), 'assistant')).toBe(true);
    expect(visiblePour(fiche({ niveau: 'eteint' }), 'assistant')).toBe(true);
    for (const niveau of ['plus_tard', 'jamais'] as const) {
      expect(visiblePour(fiche({ niveau }), 'assistant')).toBe(false);
      expect(visiblePour(fiche({ niveau, partageeAvecAssistant: true }), 'assistant')).toBe(true);
    }
  });
  it('l’assistant ne voit ni les risques, ni les réponses, ni les dépendances invisibles', () => {
    const cachee = fiche({ numero: 'X', niveau: 'jamais' });
    const vue = fiche({ numero: 'Y' });
    const f = geler(fiche({ risque: 'Risque.', reponsesRequises: ['Y'], dependances: ['X', 'Y', 'INCONNUE'] }));
    const g = vuePour(f, 'assistant', [f, cachee, vue]);
    expect(g).toMatchObject({ risque: null, reponsesRequises: [], dependances: ['Y'] });
    expect(vuePour({ ...f, partageeAvecAssistant: true }, 'assistant', [cachee, vue]))
      .toMatchObject({ risque: 'Risque.', reponsesRequises: ['Y'], dependances: ['Y'] });
    expect(vuePour(f, 'proprietaire', [])).toEqual(f);
    expect(vuePour(cachee, 'assistant', [])).toBeNull();
  });
});
