import { readFileSync } from 'node:fs';
import { schemaExport, type Element } from './schema.ts';

/** Fichier absent, illisible, invalide ou vide : liste vide, jamais d'erreur. */
export function lireElements(chemin: string | undefined): Element[] {
  if (!chemin) return [];
  try {
    const lu = schemaExport.safeParse(JSON.parse(readFileSync(chemin, 'utf8')));
    if (lu.success) return lu.data.elements;
    console.warn('EXPORT_PUBLIC : fichier invalide. Le site reste « en préparation ».');
  } catch {
    console.warn('EXPORT_PUBLIC : fichier illisible. Le site reste « en préparation ».');
  }
  return [];
}
