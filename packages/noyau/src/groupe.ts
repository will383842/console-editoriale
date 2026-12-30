/** Lancement groupé : tout ou rien. Il lève la cadence (règle 8), et elle seule. */
import { allumerSansControle, blocageCadence, raisonsDeFiche, type ContexteAllumage } from './allumage';
import { ROLE_INSUFFISANT, refus, succes } from './resultat';
import type { Blocage, Fiche, Resultat } from './types';

const sansDoublon = (fs: Fiche[]) => [...new Map(fs.map((f) => [f.numero, f])).values()];

export function blocagesGroupe(fs: Fiche[], ctx: ContexteAllumage): Blocage[] {
  if (ctx.role !== 'proprietaire') return [ROLE_INSUFFISANT];
  const lot = sansDoublon(fs);
  const lancees = new Set(lot.map((f) => f.numero));
  // Les fiches du lot remplacent leur copie du contexte.
  const fiches = [...ctx.fiches, ...lot];
  const raisons = lot.flatMap((f) =>
    raisonsDeFiche(f, { ...ctx, fiches }, lancees).map((r) => ({
      ...r,
      message: `${f.numero} : ${r.message}`,
      fiches: r.fiches ?? [f.numero],
    })));
  // Une fiche seule n'est pas un groupe : la cadence reste due.
  return lot.length === 1 ? [...raisons, ...blocageCadence(ctx)] : raisons;
}

export function allumerGroupe(fs: Fiche[], ctx: ContexteAllumage): Resultat<Fiche[]> {
  const raisons = blocagesGroupe(fs, ctx);
  return raisons.length > 0
    ? refus(...raisons)
    : succes(sansDoublon(fs).map((f) => allumerSansControle(f, ctx.maintenant)));
}
