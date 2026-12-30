/** Schémas Zod stricts. Ils ne transforment rien : ce qui est lu est ce qui a été écrit. */
import { NIVEAUX, PUBLICS, type Fiche, type Usage, type Version } from '@console/noyau';
import { z } from 'zod';
import { LIMITES } from './limites';

const texte = (max = 500) => z.string().max(max, `${max} caractères au plus.`);
const requis = (max = 500) => texte(max).refine((t) => t.trim() !== '', 'Ce champ est obligatoire.');
const facultatif = (max = 500) => texte(max).nullable();
const LONG = 100_000;

export const jour = z.iso.date('Date attendue : AAAA-MM-JJ.');
export const instant = z.iso.datetime('Date et heure attendues, en UTC.');
export const numero = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/, 'Numéro non reconnu.');
export const lien = z
  .url({ protocol: /^https?$/, message: 'Le lien doit commencer par http:// ou https://.' })
  .max(2000);

const sansDoublon = <T extends z.ZodType>(element: T, max: number) =>
  z
    .array(element)
    .max(max)
    .refine((l) => new Set(l.map((x) => String(x).toLowerCase())).size === l.length, 'Un élément est en double.');

export const empreinte = z.string().regex(/^[a-f0-9]{64}$/, 'Empreinte d’image non reconnue.');

export const version: z.ZodType<Version> = z.strictObject({
  numero: z.int().positive(),
  textePublic: texte(LONG),
  creeeLe: instant,
  creeePar: requis(),
  valideeLe: instant.nullable(),
  valideePar: facultatif(),
  image: empreinte.nullable().optional(),
});

export const champsFiche = {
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
    .max(LIMITES.versions)
    .refine((v) => new Set(v.map((x) => x.numero)).size === v.length, 'Deux versions ont le même numéro.'),
};

export const fiche: z.ZodType<Fiche> = z.strictObject(champsFiche);

export const usage: z.ZodType<Usage> = z.strictObject({
  id: requis(100),
  fiche: numero,
  versionNumero: z.int().positive(),
  support: requis(60),
  lien: lien.nullable(),
  texteExact: texte(LONG),
  sortiLe: jour,
  retireLe: jour.nullable(),
  tiersNonMaitrise: z.boolean(),
});

export interface TypeContenu {
  code: string;
  nom: string;
  prefixe: string;
  ordre: number;
  actif: boolean;
}
export const typeContenu: z.ZodType<TypeContenu> = z.strictObject({
  code: requis(40),
  nom: requis(60),
  prefixe: requis(6),
  ordre: z.int(),
  actif: z.boolean(),
});

export interface EntreeJournal {
  id: number;
  le: string;
  compteId: string | null;
  auteur: string;
  action: string;
  cible: string | null;
  details: Record<string, unknown> | null;
}
export const entreeJournal: z.ZodType<EntreeJournal> = z.strictObject({
  id: z.int().positive(),
  le: instant,
  compteId: facultatif(),
  auteur: requis(),
  action: requis(),
  cible: facultatif(),
  details: z.record(z.string(), z.json()).nullable(),
});

export const reglages = z
  .record(z.string().max(60), z.json())
  .refine((r) => Object.keys(r).length <= LIMITES.reglages, 'Trop de réglages.');
