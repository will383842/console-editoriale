import { lienSur } from './texte.ts';

export interface Reglages {
  nom: string | null;
  url: string | null;
  contact: string | null;
  mentions: string | null;
  indexationDemandee: boolean;
}

export function lireReglages(env: Record<string, string | undefined>): Reglages {
  const valeur = (cle: string) => env[cle]?.trim() || null;
  const contact = valeur('CONTACT_ADRESSE');
  return {
    nom: valeur('NOM_AFFICHE'),
    url: lienSur(valeur('SITE_URL'))?.replace(/\/+$/, '') ?? null,
    contact: contact && /^[^\s@:?&<>"]+@[^\s@:?&<>"]+\.[a-z]{2,}$/i.test(contact) ? contact : null,
    mentions: valeur('MENTIONS_LEGALES'),
    indexationDemandee: env.SITE_INDEXABLE === 'oui',
  };
}

/** Sans SITE_URL, ni adresse canonique ni sitemap : le site reste non indexé. */
export function estIndexable(reglages: Reglages, nombreElements: number): boolean {
  return reglages.indexationDemandee && reglages.url !== null && nombreElements > 0;
}
