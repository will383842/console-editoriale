/** Questions posées au noyau pour l'écran et les actions. Aucune règle écrite ici. */
import {
  blocagesAllumage, construireExport, desarchiver, exportables,
  type Blocage, type ContexteAllumage, type ElementPublic, type Fiche, type Instant, type Role,
} from '@console/noyau';
import type { Sql } from '@/serveur/base';
import { chargerToutesLesFiches, dernierAllumage } from '@/serveur/fiches';

/** Toutes les fiches, pour les règles seulement : ne jamais les montrer telles quelles. */
export const contexte = (db: Sql, role: Role, maintenant: Instant): ContexteAllumage => ({
  role,
  maintenant,
  fiches: chargerToutesLesFiches(db),
  dernierAllumage: dernierAllumage(db),
});

/**
 * Ce que la fiche montrerait dehors, construit par la liste blanche du noyau.
 * On lève ce qui la retient, pour voir ses mots même avant de l'allumer.
 */
export function apercuPublic(f: Fiche, maintenant: Instant): ElementPublic | null {
  const libre: Fiche = {
    ...f,
    allumee: true,
    archiveeLe: null,
    niveau: 'ouvert',
    dependances: [],
    reponsesRequises: [],
    personnes: [],
    droits: { contenuDeTiers: false, titulaire: null, usagePermis: null, piece: null, finLe: null },
  };
  return construireExport([libre], maintenant).elements[0] ?? null;
}

/** Vrai si le passage de `avant` à `apres` change quelque chose à ce qui est, ou sera, public. */
export function changeLePublic(avant: Fiche, apres: Fiche, toutes: Fiche[], maintenant: Instant): boolean {
  if (!avant.allumee) return false;
  if (JSON.stringify(apercuPublic(avant, maintenant)) !== JSON.stringify(apercuPublic(apres, maintenant))) return true;
  const dehors = (fiches: Fiche[]) => JSON.stringify(construireExport(fiches, maintenant).elements);
  return dehors(toutes) !== dehors(toutes.map((x) => (x.numero === apres.numero ? apres : x)));
}

/** Allumée, mais absente de l'export. */
export const estRetenue = (f: Fiche, toutes: Fiche[], maintenant: Instant): boolean =>
  f.allumee && !exportables(toutes, maintenant).some((x) => x.numero === f.numero);

/** Les fiches allumées qu'elle retient, étant archivée, et qui sortiraient de nouveau sans cela. */
export function reviendraientSiDesarchivee(f: Fiche, { role, maintenant, fiches }: ContexteAllumage): string[] {
  const r = desarchiver(f, { role });
  if (!r.ok) return [];
  const avant = new Set(exportables(fiches, maintenant).map((x) => x.numero));
  return exportables(fiches.map((x) => (x.numero === f.numero ? r.valeur : x)), maintenant)
    .map((x) => x.numero)
    .filter((n) => !avant.has(n));
}

/** Les raisons qui tiennent à la fiche, sans celles du geste d'allumer. */
const RAISONS_DE_RETENUE = new Set([
  'archivee', 'niveau_jamais', 'mots_non_valides', 'dependance_eteinte',
  'reponse_manquante', 'droits_manquants', 'droits_expires', 'accord_manquant',
]);

/** Toutes les raisons à montrer. Pour l'assistant, la fiche passée est sa vue : rien de caché ne fuit. */
export function raisons(f: Fiche, ctx: ContexteAllumage): Blocage[] {
  const toutes = blocagesAllumage(f, ctx).filter((b) => b.code !== 'role_insuffisant');
  return f.allumee ? toutes.filter((b) => RAISONS_DE_RETENUE.has(b.code)) : toutes;
}
