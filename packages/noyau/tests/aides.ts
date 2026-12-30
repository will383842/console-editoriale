import type { ContexteAllumage, Fiche, Resultat, Version } from '../src/index';

export const MAINTENANT = '2027-03-10T09:00:00.000Z';

export const version = (changement: Partial<Version> = {}): Version => ({
  numero: 1,
  textePublic: 'Texte validé.',
  creeeLe: '2027-01-01T09:00:00.000Z',
  creeePar: 'Camille Exemple',
  valideeLe: '2027-01-02T09:00:00.000Z',
  valideePar: 'Camille Exemple',
  ...changement,
});
export const enAttente = (numero = 2, textePublic = 'Texte en attente.'): Version =>
  version({ numero, textePublic, valideeLe: null, valideePar: null });

/** Fiche prête à allumer : validée, éteinte, sans aucun blocage. */
export const fiche = (changement: Partial<Fiche> = {}): Fiche => ({
  numero: 'A-01',
  type: 'conviction',
  titre: 'Titre de travail secret',
  titrePublic: 'Titre public',
  resume: 'Résumé de réserve.',
  source: 'Source de réserve',
  auteur: null,
  dateEvenement: '2026-03-01',
  lien: 'https://exemple.test/a',
  droits: { contenuDeTiers: false, titulaire: null, usagePermis: null, piece: null, finLe: null },
  personnes: [],
  publics: ['medias'],
  etiquettes: ['essai'],
  niveau: 'ouvert',
  allumee: false,
  allumeeLe: null,
  eteinteLe: null,
  premiereConfirmationLe: null,
  dependances: [],
  reponsesRequises: [],
  signal: null,
  risque: null,
  supports: ['site'],
  rappelLe: null,
  partageeAvecAssistant: false,
  archiveeLe: null,
  versions: [version()],
  ...changement,
});
export const allumee = (changement: Partial<Fiche> = {}): Fiche =>
  fiche({ allumee: true, allumeeLe: '2027-01-05T09:00:00.000Z', ...changement });

export const contexte = (changement: Partial<ContexteAllumage> = {}): ContexteAllumage => ({
  role: 'proprietaire',
  maintenant: MAINTENANT,
  fiches: [],
  dernierAllumage: null,
  ...changement,
});

export function reussi<T>(r: Resultat<T>): T {
  if (!r.ok) throw new Error(`Refus inattendu : ${r.blocages.map((b) => b.code).join(', ')}`);
  return r.valeur;
}
export const codes = <T>(r: Resultat<T>): string[] => (r.ok ? [] : r.blocages.map((b) => b.code));

export function geler<T>(objet: T): T {
  if (objet !== null && typeof objet === 'object') {
    Object.values(objet).forEach(geler);
    Object.freeze(objet);
  }
  return objet;
}
