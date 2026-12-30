import { schemaExportPublic } from '@console/noyau';
import { readFileSync } from 'node:fs';
import type { Element } from './schema.ts';

const erreur = (chemin: string, raison: string) =>
  new Error(`EXPORT_PUBLIC : ${raison} (${chemin}). Construction arrêtée. Refaites l'export depuis la console.`);

/**
 * Variable absente, fichier absent ou vide : liste vide, le site est « en préparation ».
 * Fichier illisible ou invalide : erreur, la construction s'arrête. Rien n'est publié à moitié.
 */
export function lireElements(chemin: string | undefined): Element[] {
  if (!chemin) return [];
  let texte: string;
  try {
    texte = readFileSync(chemin, 'utf8');
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException).code === 'ENOENT') {
      console.warn('EXPORT_PUBLIC : fichier absent. Le site reste « en préparation ».');
      return [];
    }
    throw erreur(chemin, 'fichier illisible');
  }
  if (!texte.trim()) return [];
  let json: unknown;
  try {
    json = JSON.parse(texte);
  } catch {
    throw erreur(chemin, 'ce fichier n’est pas du JSON');
  }
  const lu = schemaExportPublic.safeParse(json);
  if (lu.success) return lu.data.elements;
  // Où est le problème, sans recopier les valeurs : un journal de construction peut être lu par d'autres.
  const ou = lu.error.issues.slice(0, 5).map((i) => `${i.path.join('.') || 'racine'} [${i.code}]`);
  throw erreur(chemin, `export invalide : ${ou.join(', ')}`);
}
