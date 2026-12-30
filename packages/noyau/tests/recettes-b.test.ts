/** Recettes B : voir toutes les fiches d'un coup donne exactement la même chose qu'une par une. */
import { describe, expect, it } from 'vitest';
import { vuePour, vuesPour, type Fiche } from '../src';

const fiche = (numero: string, champs: Partial<Fiche>): Fiche => ({
  numero, type: 'video', titre: numero, titrePublic: null, resume: '', source: null, auteur: null,
  dateEvenement: null, lien: null,
  droits: { contenuDeTiers: false, titulaire: null, usagePermis: null, piece: null, finLe: null },
  personnes: [], publics: [], etiquettes: [], niveau: 'eteint', allumee: false, allumeeLe: null, eteinteLe: null,
  premiereConfirmationLe: null, dependances: [], reponsesRequises: [], signal: null, risque: null, supports: [],
  rappelLe: null, partageeAvecAssistant: false, archiveeLe: null, versions: [], ...champs,
});

const toutes = [
  fiche('A', { dependances: ['B', 'C'], reponsesRequises: ['B', 'C'], risque: 'r' }),
  fiche('B', {}),
  fiche('C', { niveau: 'jamais' }),
  fiche('D', { niveau: 'plus_tard', partageeAvecAssistant: true, dependances: ['C', 'B'], reponsesRequises: ['C', 'B'], risque: 'r' }),
];

describe('vuesPour', () => {
  it.each(['proprietaire', 'assistant', 'lecteur'] as const)('%s', (role) => {
    expect(vuesPour(toutes, role)).toEqual(toutes.flatMap((f) => vuePour(f, role, toutes) ?? []));
  });
  it('l’assistant ne voit ni fiche cachée ni lien vers elle', () => {
    const vues = vuesPour(toutes, 'assistant');
    expect(vues.map((f) => f.numero)).toEqual(['A', 'B', 'D']);
    expect(vues[0]).toMatchObject({ dependances: ['B'], reponsesRequises: [], risque: null });
    expect(vues[2]).toMatchObject({ dependances: ['B'], reponsesRequises: ['B'], risque: 'r' });
  });
});
