import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chiffrer, ecrireExportComplet, exporterCsv } from '@console/donnees';
import { construireExportDuSite, jourParis, vuePour } from '@console/noyau';
import Database from 'better-sqlite3';
import { z } from 'zod';
import type { Base } from '@/serveur/base';
import { executer, type Demande } from '@/serveur/executer';
import { chargerToutesLesFiches } from '@/serveur/fiches';
import { PROPRIETAIRE } from '@/serveur/roles';
import { listerSauvegardes } from '@/serveur/sauvegarde';
import { valider } from '@/serveur/validation';
import { exiger } from './acces';
import { lireImagesCitees, lireJournalComplet, lireReglages, lireTypesComplets, lireUsages } from './lecture';

export interface Fichier {
  nom: string;
  type: string;
  contenu: Uint8Array;
}

const action = (nom: string) => ({ nom, roles: PROPRIETAIRE });
const nomDate = (debut: string, fin: string) => `${debut}-${jourParis(new Date().toISOString())}.${fin}`;
const JSON_TYPE = 'application/json';

/** Tout, en JSON ouvert. Ni comptes ni secrets. */
export function exporterComplet(base: Base, demande: Demande): Fichier {
  return executer(base, demande, action('donnees.export_complet'), ({ db, maintenant }) => ({
    nom: nomDate('export-complet', 'json'),
    type: JSON_TYPE,
    contenu: ecrireExportComplet({
      exporteLe: maintenant,
      fiches: chargerToutesLesFiches(db),
      usages: lireUsages(db),
      journal: lireJournalComplet(db),
      types: lireTypesComplets(db),
      reglages: lireReglages(db),
      images: lireImagesCitees(db),
    }),
  }));
}

export function exporterTableau(base: Base, demande: Demande): Fichier {
  return executer(base, demande, action('donnees.export_csv'), ({ db, session }) => {
    const toutes = chargerToutesLesFiches(db);
    return {
      nom: nomDate('fiches', 'csv'),
      type: 'text/csv;charset=utf-8',
      contenu: exporterCsv(toutes, { vue: (f) => vuePour(f, session.compte.role, toutes) }),
    };
  });
}

export interface ExportPublicFait extends Fichier {
  elements: number;
  /** `null` : la variable EXPORT_PUBLIC n'existe pas, rien n'est écrit sur le serveur. */
  site: 'ecrit' | 'echec' | null;
}

/** Écrit le fichier d'un seul coup : le site ne lit jamais un fichier à moitié écrit. */
export function ecrireAtomique(chemin: string, contenu: Uint8Array): void {
  const provisoire = `${chemin}.${randomUUID()}.partiel`;
  try {
    mkdirSync(path.dirname(chemin), { recursive: true });
    writeFileSync(provisoire, contenu, { flag: 'wx' });
    renameSync(provisoire, chemin);
  } finally {
    rmSync(provisoire, { force: true });
  }
}

export function exporterPublic(
  base: Base,
  demande: Demande,
  cible: string | undefined = process.env.EXPORT_PUBLIC,
): ExportPublicFait {
  const { contenu, elements } = executer(base, demande, action('donnees.export_public'), ({ db, maintenant }) => {
    const sortie = construireExportDuSite(chargerToutesLesFiches(db), maintenant);
    return {
      contenu: new TextEncoder().encode(`${JSON.stringify(sortie, null, 1)}\n`),
      elements: sortie.elements.length,
    };
  });
  let site: ExportPublicFait['site'] = null;
  if (cible) {
    try {
      ecrireAtomique(path.resolve(/*turbopackIgnore: true*/ cible), contenu);
      site = 'ecrit';
    } catch (erreur) {
      console.error('L’export public n’a pas pu être écrit.', erreur);
      site = 'echec';
    }
  }
  return { nom: 'export-public.json', type: JSON_TYPE, contenu, elements, site };
}

export const dossierTravail = (base: Base) => path.join(base.dossier, 'restauration');

const phrases = z
  .strictObject({
    phrase: z.string().min(12, 'La phrase doit avoir au moins 12 caractères.').max(500, '500 caractères au plus.'),
    confirmation: z.string().max(500),
  })
  .refine((s) => s.phrase === s.confirmation, {
    path: ['confirmation'],
    message: 'Les deux phrases ne sont pas les mêmes.',
  });

/** Copie chiffrée de toute la base, comptes compris. La phrase n'est jamais enregistrée. */
export async function creerCopie(
  base: Base,
  demande: Demande,
  saisie: { phrase: string; confirmation: string },
): Promise<Fichier> {
  exiger(base, demande);
  const { phrase } = valider(phrases, saisie);
  executer(base, demande, action('donnees.copie_chiffree'), () => {});
  const dossier = path.join(dossierTravail(base), randomUUID());
  mkdirSync(dossier, { recursive: true, mode: 0o700 });
  try {
    const provisoire = path.join(dossier, 'copie.sqlite');
    await base.db.backup(provisoire);
    const copie = new Database(provisoire);
    try {
      // Aucune session ne voyage, et aucune trace effacée ne reste dans les pages libres.
      copie.prepare('DELETE FROM sessions').run();
      copie.exec('VACUUM');
    } finally {
      copie.close();
    }
    return {
      nom: nomDate('copie-console', 'chiffre'),
      type: 'application/octet-stream',
      contenu: await chiffrer(readFileSync(provisoire), phrase),
    };
  } finally {
    rmSync(dossier, { recursive: true, force: true });
  }
}

/** Les sauvegardes automatiques, de la plus récente à la plus ancienne. */
export function sauvegardesPourEcran(dossier: string): { nom: string; faiteLe: string; octets: number }[] {
  return listerSauvegardes(dossier)
    .reverse()
    .map((s) => ({ nom: s.nom, faiteLe: s.faiteLe, octets: statSync(s.chemin).size }));
}
