import { NIVEAUX, PUBLICS } from '@console/noyau';
import { z } from 'zod';
import { SaisieInvalide } from './erreurs';

const LONG = 100_000;
const texte = (max = 500) => z.string().max(max, `${max} caractères au plus.`);
const requis = (max = 500) => texte(max).trim().min(1, 'Ce champ est obligatoire.');
const facultatif = (max = 500) => texte(max).nullable();

export const jour = z.iso.date('Date attendue : AAAA-MM-JJ.');
export const instant = z.iso.datetime('Date et heure attendues.');
export const numero = z
  .string()
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/, 'Numéro non reconnu.');
export const lien = z
  .url({ protocol: /^https?$/, message: 'Le lien doit commencer par http:// ou https://.' })
  .max(2000);

const sansDoublon = <T extends z.ZodType>(element: T, max: number) =>
  z
    .array(element)
    .max(max)
    .refine((l) => new Set(l.map((x) => String(x).toLowerCase())).size === l.length, 'Un élément est en double.');

export const version = z.strictObject({
  numero: z.int().positive(),
  textePublic: texte(LONG),
  creeeLe: instant,
  creeePar: requis(),
  valideeLe: instant.nullable(),
  valideePar: facultatif(),
  image: z.string().regex(/^[a-f0-9]{64}$/, 'Image non reconnue.').nullable().optional(),
});

export const fiche = z.strictObject({
  numero,
  type: requis(60),
  titre: requis(),
  titrePublic: facultatif(),
  resume: texte(10_000),
  source: facultatif(2000),
  auteur: facultatif(),
  dateEvenement: jour.nullable(),
  lien: lien.nullable(),
  droits: z.strictObject({
    contenuDeTiers: z.boolean(),
    titulaire: facultatif(),
    usagePermis: facultatif(2000),
    piece: facultatif(2000),
    finLe: jour.nullable(),
  }),
  personnes: z
    .array(z.strictObject({ nom: requis(), accordEcrit: z.boolean(), piece: facultatif(2000) }))
    .max(100),
  publics: sansDoublon(z.enum(PUBLICS), PUBLICS.length),
  etiquettes: sansDoublon(requis(60), 50),
  niveau: z.enum(NIVEAUX),
  allumee: z.boolean(),
  allumeeLe: instant.nullable(),
  eteinteLe: instant.nullable(),
  premiereConfirmationLe: instant.nullable(),
  dependances: sansDoublon(numero, 200),
  reponsesRequises: sansDoublon(numero, 200),
  signal: facultatif(2000),
  risque: facultatif(5000),
  supports: sansDoublon(requis(60), 50),
  rappelLe: jour.nullable(),
  partageeAvecAssistant: z.boolean(),
  archiveeLe: instant.nullable(),
  versions: z
    .array(version)
    .max(1000)
    .refine((v) => new Set(v.map((x) => x.numero)).size === v.length, 'Deux versions ont le même numéro.'),
});

/** Valide, ou lève une `SaisieInvalide` avec le message de chaque champ. */
export function valider<T>(schema: z.ZodType<T>, valeur: unknown): T {
  const resultat = schema.safeParse(valeur);
  if (resultat.success) return resultat.data;
  const champs: Record<string, string> = {};
  for (const probleme of resultat.error.issues) {
    champs[probleme.path.join('.')] ??= probleme.message;
  }
  throw new SaisieInvalide('Vérifiez les champs signalés.', champs);
}
