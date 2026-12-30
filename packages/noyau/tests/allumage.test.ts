import { describe, expect, it } from 'vitest';
import { allumer, blocagesAllumage, confirmerPlusTard, exportables, statut } from '../src/index';
import type { Fiche } from '../src/index';
import { MAINTENANT, allumee, codes, contexte, enAttente, fiche, geler, reussi } from './aides';

const blocages = (f: Fiche, ctx = contexte()) => blocagesAllumage(f, ctx).map((b) => b.code);
const tiers = { contenuDeTiers: true, titulaire: 'Atelier Exemple', usagePermis: 'site', piece: null, finLe: null };

describe('allumer', () => {
  it('allume une fiche sans blocage', () => {
    const f = geler(fiche());
    expect(blocages(f)).toEqual([]);
    expect(reussi(allumer(f, contexte()))).toMatchObject({ allumee: true, allumeeLe: MAINTENANT, premiereConfirmationLe: null });
    expect(f.allumee).toBe(false);
  });

  it.each(['assistant', 'lecteur'] as const)('%s n’allume pas', (role) => {
    expect(codes(allumer(fiche(), contexte({ role })))).toEqual(['role_insuffisant']);
  });

  it('refuse une fiche déjà allumée ou archivée', () => {
    expect(blocages(allumee())).toEqual(['deja_allumee']);
    expect(blocages(fiche({ archiveeLe: MAINTENANT }))).toEqual(['archivee']);
  });

  it('règle 1 : niveau « jamais »', () => {
    expect(blocages(fiche({ niveau: 'jamais' }))).toEqual(['niveau_jamais']);
  });

  it('règle 2 : aucune version validée', () => {
    expect(blocages(fiche({ versions: [enAttente(1)] }))).toEqual(['mots_non_valides']);
    expect(blocages(fiche({ versions: [] }))).toEqual(['mots_non_valides']);
  });

  it('règle 3 : dépendance éteinte, archivée ou absente', () => {
    const f = fiche({ dependances: ['B', 'C', 'D'] });
    const ctx = contexte({ fiches: [f, fiche({ numero: 'B' }), allumee({ numero: 'D', archiveeLe: MAINTENANT })] });
    expect(blocagesAllumage(f, ctx)).toEqual([expect.objectContaining({ code: 'dependance_eteinte', fiches: ['B', 'C', 'D'] })]);
    expect(blocages(f, contexte({ fiches: [allumee({ numero: 'B' }), allumee({ numero: 'C' }), allumee({ numero: 'D' })] }))).toEqual([]);
  });

  it('règle 3 : une dépendance allumée mais hors de l’export compte comme éteinte', () => {
    const f = fiche({ dependances: ['B'] });
    const ctx = contexte({ fiches: [allumee({ numero: 'B', dependances: ['C'] }), fiche({ numero: 'C' })] });
    expect(blocages(f, ctx)).toEqual(['dependance_eteinte']);
  });

  it('règle 3 : relancer une fiche d’un cycle reste possible', () => {
    const a = fiche({ numero: 'A', dependances: ['B'] });
    const b = allumee({ numero: 'B', dependances: ['A'] });
    expect(blocages(a, contexte({ fiches: [a, b] }))).toEqual([]);
    expect(blocages(fiche({ dependances: ['A-01'] }))).toEqual([]);
  });

  it('règle 4 : réponse requise non validée', () => {
    const f = fiche({ reponsesRequises: ['R', 'S'] });
    const ctx = contexte({ fiches: [fiche({ numero: 'R', versions: [enAttente(1)] })] });
    expect(blocagesAllumage(f, ctx)).toEqual([expect.objectContaining({ code: 'reponse_manquante', fiches: ['R', 'S'] })]);
    expect(blocages(f, contexte({ fiches: [fiche({ numero: 'R' }), fiche({ numero: 'S', niveau: 'jamais' })] }))).toEqual([]);
  });

  it.each([
    ['titulaire', null], ['titulaire', '  '], ['usagePermis', null], ['usagePermis', ''],
  ])('règle 5 : contenu de tiers sans %s (%j)', (champ, valeur) => {
    expect(blocages(fiche({ droits: { ...tiers, [champ]: valeur } }))).toEqual(['droits_manquants']);
  });

  it('règle 5 : contenu de tiers avec droits remplis', () => {
    expect(blocages(fiche({ droits: tiers }))).toEqual([]);
  });

  it('règle 5 : les droits valent jusqu’au dernier jour compris, à Paris', () => {
    const f = fiche({ droits: { ...tiers, finLe: '2027-03-10' } });
    expect(blocages(f, contexte({ maintenant: '2027-03-10T22:59:00.000Z' }))).toEqual([]);
    expect(blocages(f, contexte({ maintenant: '2027-03-10T23:00:00.000Z' }))).toEqual(['droits_expires']);
  });

  it('règle 5 : une date de fin illisible vaut droits expirés', () => {
    expect(blocages(fiche({ droits: { ...tiers, finLe: 'bientôt' } }))).toEqual(['droits_expires']);
  });

  it('règle 6 : personne citée sans accord', () => {
    const personnes = [
      { nom: 'Camille Exemple', accordEcrit: true, piece: null },
      { nom: 'Claude Exemple', accordEcrit: false, piece: 'brouillon' },
    ];
    expect(blocages(fiche({ personnes }))).toEqual(['accord_manquant']);
  });

  it('règle 8 : moins de 14 jours après un autre allumage', () => {
    const ctx = contexte({ dernierAllumage: '2027-02-25T09:00:00.000Z' });
    expect(blocagesAllumage(fiche(), ctx)).toEqual([expect.objectContaining({ code: 'cadence', jusquAu: '2027-03-11' })]);
    expect(blocages(fiche(), contexte({ dernierAllumage: '2027-02-24T23:30:00.000Z' }))).toEqual(['cadence']);
    expect(blocages(fiche(), contexte({ dernierAllumage: '2027-02-24T09:00:00.000Z' }))).toEqual([]);
  });

  it('rend TOUTES les raisons, pas seulement la première', () => {
    const f = fiche({
      niveau: 'jamais', versions: [], dependances: ['B'], reponsesRequises: ['R'], archiveeLe: MAINTENANT,
      droits: { ...tiers, titulaire: null, finLe: '2027-01-01' },
      personnes: [{ nom: 'Camille Exemple', accordEcrit: false, piece: null }],
    });
    expect(blocages(f, contexte({ dernierAllumage: MAINTENANT }))).toEqual([
      'archivee', 'niveau_jamais', 'mots_non_valides', 'dependance_eteinte', 'reponse_manquante',
      'droits_manquants', 'droits_expires', 'accord_manquant', 'cadence',
    ]);
    const r = allumer(f, contexte({ dernierAllumage: MAINTENANT }));
    expect(codes(r)).toHaveLength(9);
  });

  it('chaque blocage a une phrase', () => {
    for (const b of blocagesAllumage(fiche({ versions: [], niveau: 'plus_tard' }), contexte({ dernierAllumage: MAINTENANT }))) {
      expect(b.message.length).toBeGreaterThan(10);
    }
  });

  it('ne dit pas à l’assistant ce qu’il ne doit pas voir', () => {
    const f = fiche({ niveau: 'jamais', dependances: ['X'] });
    expect(blocages(f, contexte({ role: 'assistant' }))).toEqual(['role_insuffisant']);
    const g = fiche({ dependances: ['X', 'Y'] });
    const ctx = contexte({ role: 'assistant', fiches: [fiche({ numero: 'X', niveau: 'jamais' }), fiche({ numero: 'Y' })] });
    expect(blocagesAllumage(g, ctx).find((b) => b.code === 'dependance_eteinte')?.fiches).toEqual(['Y']);
  });

  it('un rappel échu n’allume rien', () => {
    const f = fiche({ rappelLe: '2027-01-01' });
    expect(exportables([f], MAINTENANT)).toEqual([]);
    expect(statut(f)).toBe('pret');
  });
});

describe('règle 7 : niveau « plus tard », double confirmation', () => {
  const PREMIERE = '2027-03-20T09:00:00.000Z';
  const f = (premiere: string | null = PREMIERE) => fiche({ niveau: 'plus_tard', premiereConfirmationLe: premiere });
  const le = (maintenant: string) => contexte({ maintenant });

  it('demande une première confirmation', () => {
    expect(blocages(f(null))).toEqual(['premiere_confirmation']);
    const g = reussi(confirmerPlusTard(geler(f(null)), contexte()));
    expect(g.premiereConfirmationLe).toBe(MAINTENANT);
    expect(g.allumee).toBe(false);
  });

  it('refuse le même jour de Paris, même après minuit UTC', () => {
    expect(blocagesAllumage(f('2027-03-19T23:30:00.000Z'), le('2027-03-20T22:00:00.000Z')))
      .toEqual([expect.objectContaining({ code: 'seconde_confirmation_trop_tot', jusquAu: '2027-03-21' })]);
  });

  it('accepte le lendemain à Paris, même quelques minutes après', () => {
    expect(blocages(f('2027-03-20T22:50:00.000Z'), le('2027-03-20T23:10:00.000Z'))).toEqual([]);
  });

  it('accepte jusqu’à 7 jours après, malgré le changement d’heure', () => {
    // Le 7e jour après le 20 mars est le 27 ; le 8e est le 28, jour du passage à l'heure d'été.
    expect(blocages(f(), le('2027-03-27T22:59:00.000Z'))).toEqual([]);
    expect(blocages(f(), le('2027-03-27T23:00:00.000Z'))).toEqual(['premiere_confirmation']);
  });

  it('refuse une première confirmation datée du futur', () => {
    expect(blocages(f(), le('2027-03-19T09:00:00.000Z'))).toEqual(['premiere_confirmation']);
  });

  it('une nouvelle confirmation ne remplace qu’une confirmation périmée', () => {
    expect(reussi(confirmerPlusTard(f(), le('2027-03-22T09:00:00.000Z'))).premiereConfirmationLe).toBe(PREMIERE);
    expect(reussi(confirmerPlusTard(f(), le('2027-04-20T09:00:00.000Z'))).premiereConfirmationLe).toBe('2027-04-20T09:00:00.000Z');
  });

  it('ne note rien pour un autre niveau', () => {
    expect(reussi(confirmerPlusTard(fiche(), contexte())).premiereConfirmationLe).toBeNull();
  });

  it('refuse la confirmation au mauvais rôle ou à la mauvaise fiche', () => {
    expect(codes(confirmerPlusTard(f(null), contexte({ role: 'assistant' })))).toEqual(['role_insuffisant']);
    expect(codes(confirmerPlusTard(fiche({ niveau: 'jamais' }), contexte()))).toEqual(['niveau_jamais']);
    expect(codes(confirmerPlusTard(allumee({ niveau: 'plus_tard' }), contexte()))).toEqual(['deja_allumee']);
    expect(codes(confirmerPlusTard(fiche({ niveau: 'plus_tard', archiveeLe: MAINTENANT }), contexte()))).toEqual(['archivee']);
  });

  it('allumer est la seconde confirmation et efface la première', () => {
    expect(reussi(allumer(f(), le('2027-03-21T09:00:00.000Z')))).toMatchObject({ allumee: true, premiereConfirmationLe: null });
  });
});
