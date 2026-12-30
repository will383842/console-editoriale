/** Contrat commun. Toute modification se dit dans la description de la PR. */
export const NIVEAUX = ['ouvert', 'eteint', 'plus_tard', 'jamais'] as const;
export type Niveau = (typeof NIVEAUX)[number];
export const PUBLICS = ['medias', 'dirigeants', 'grand_public'] as const;
export type Public = (typeof PUBLICS)[number];
export const ROLES = ['proprietaire', 'assistant', 'lecteur'] as const;
export type Role = (typeof ROLES)[number];

/** Date et heure ISO 8601 en UTC, par exemple 2027-01-05T09:00:00.000Z. */
export type Instant = string;
/** Date seule AAAA-MM-JJ, lue à l'heure de Paris. */
export type Jour = string;

export interface Droits {
  contenuDeTiers: boolean;
  titulaire: string | null;
  usagePermis: string | null;
  piece: string | null;
  finLe: Jour | null;
}
export interface PersonneCitee {
  nom: string;
  accordEcrit: boolean;
  piece: string | null;
}
export interface Version {
  numero: number;
  textePublic: string;
  /** Empreinte SHA-256 de l'image enregistrée. Absent vaut `null`. */
  image?: string | null;
  creeeLe: Instant;
  creeePar: string;
  valideeLe: Instant | null;
  valideePar: string | null;
}
export interface Fiche {
  numero: string;
  type: string;
  titre: string;
  /** Titre montré au public. Le titre de travail ne sort jamais. */
  titrePublic: string | null;
  resume: string;
  source: string | null;
  auteur: string | null;
  dateEvenement: Jour | null;
  lien: string | null;
  droits: Droits;
  personnes: PersonneCitee[];
  publics: Public[];
  etiquettes: string[];
  niveau: Niveau;
  allumee: boolean;
  allumeeLe: Instant | null;
  eteinteLe: Instant | null;
  /** Première confirmation d'un niveau « plus tard ». */
  premiereConfirmationLe: Instant | null;
  dependances: string[];
  reponsesRequises: string[];
  signal: string | null;
  risque: string | null;
  supports: string[];
  rappelLe: Jour | null;
  partageeAvecAssistant: boolean;
  archiveeLe: Instant | null;
  versions: Version[];
}
export interface Usage {
  id: string;
  fiche: string;
  versionNumero: number;
  support: string;
  lien: string | null;
  texteExact: string;
  sortiLe: Jour;
  retireLe: Jour | null;
  tiersNonMaitrise: boolean;
}

export type CodeBlocage =
  | 'role_insuffisant' | 'niveau_jamais' | 'mots_non_valides' | 'dependance_eteinte'
  | 'reponse_manquante' | 'droits_manquants' | 'droits_expires' | 'accord_manquant'
  | 'premiere_confirmation' | 'seconde_confirmation_trop_tot' | 'cadence' | 'archivee' | 'deja_allumee'
  | 'niveau_non_voisin';
export interface Blocage {
  code: CodeBlocage;
  /** Phrase simple, prête à afficher. */
  message: string;
  /** Fiches concernées, quand il y en a. */
  fiches?: string[];
  /** Premier jour où le blocage tombe, s'il est connu. */
  jusquAu?: Jour;
}
export type Resultat<T> = { ok: true; valeur: T } | { ok: false; blocages: Blocage[] };

export interface ElementPublic {
  numero: string;
  type: string;
  titre: string | null;
  texte: string;
  date: Jour | null;
  lien: string | null;
  auteur: string | null;
  publics: Public[];
  supports: string[];
}
export interface ExportPublic {
  format: 'export-public';
  version: 1;
  genereLe: Instant;
  elements: ElementPublic[];
}
