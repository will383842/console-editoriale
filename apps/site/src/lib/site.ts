// Lu une fois à la construction : les réglages, les éléments et le plan.
import { resolve } from 'node:path';
import { lireElements } from './contenu.ts';
import { lirePhoto } from './photo.ts';
import { construirePlan } from './plan.ts';
import { estIndexable, lireReglages } from './reglages.ts';

export function lireSite(env: Record<string, string | undefined> = process.env) {
  const reglages = lireReglages(env);
  const chemin = env.EXPORT_PUBLIC ? resolve(/* turbopackIgnore: true */ env.EXPORT_PUBLIC) : undefined;
  const elements = lireElements(chemin);
  const plan = construirePlan(elements, reglages);
  // En préparation, rien ne s'affiche, pas même la photo.
  const photo = plan.enPreparation ? null : lirePhoto(env, reglages.nom);
  return { reglages, plan, photo, indexable: estIndexable(reglages, elements.length) };
}

let memoire: ReturnType<typeof lireSite> | undefined;
export const site = () => (memoire ??= lireSite());
