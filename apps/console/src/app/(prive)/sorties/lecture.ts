/** « Préparer une sortie » : seulement ce que le noyau laisse sortir. */
import { construireExport, exportables, versionValidee, visiblePour, type ElementPublic, type Instant, type Jour } from '@console/noyau';
import type { Lecture } from '@/serveur/contexte';
import { chargerToutesLesFiches, conditionVisibilite } from '@/serveur/fiches';

export const ELEMENTS_PAR_PAGE = 20;

/** L'aperçu de l'export public : la seule chose que le lecteur voit. */
export function apercuPublic({ db }: Lecture, maintenant: Instant): ElementPublic[] {
  return construireExport(chargerToutesLesFiches(db), maintenant).elements;
}

/** L'image validée de chaque contenu exportable, par numéro. Elle ne fait pas partie de l'export. */
export function imagesPubliques({ db }: Lecture, maintenant: Instant): Map<string, string> {
  return new Map(
    exportables(chargerToutesLesFiches(db), maintenant).flatMap((f) => {
      const image = versionValidee(f)?.image;
      return image ? [[f.numero, image] as const] : [];
    }),
  );
}

/** Le texte que l'on copie : les mots validés, puis le lien public s'il y en a un. */
export const texteACopier = (e: ElementPublic) => (e.lien ? `${e.texte}\n\n${e.lien}` : e.texte);

export interface Proposition {
  element: ElementPublic;
  /** Titre de travail : pour se repérer, il ne sort jamais. */
  titre: string;
  versionNumero: number;
  /** L'image validée, s'il y en a une. */
  image: string | null;
  prevue: boolean;
  /** Dernière sortie encore en ligne sur ce support. */
  dejaLe: Jour | null;
}

const simple = (t: string) =>
  t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae');

/** Les fiches qui peuvent sortir et que ce rôle voit. D'abord celles prévues pour ce support et pas encore sorties. */
export function propositions(lecture: Lecture, maintenant: Instant, support: string, recherche = ''): Proposition[] {
  const { db, session } = lecture;
  const { role } = session.compte;
  const toutes = chargerToutesLesFiches(db);
  const fiches = new Map(toutes.map((f) => [f.numero, f]));
  const sorties = new Map(
    (
      db
        .prepare(
          `SELECT f.numero, max(u.sorti_le) AS le FROM usages u JOIN fiches f ON f.id = u.fiche_id
           WHERE u.retire_le IS NULL AND u.support = ? COLLATE NOCASE AND ${conditionVisibilite(role)}
           GROUP BY f.numero`,
        )
        .all(support) as { numero: string; le: string }[]
    ).map((l) => [l.numero, l.le]),
  );
  const cherche = simple(recherche.trim());
  const rang = (p: Proposition) => (p.dejaLe ? 2 : p.prevue ? 0 : 1);
  return construireExport(toutes, maintenant)
    .elements.flatMap((element): Proposition[] => {
      const f = fiches.get(element.numero)!;
      if (!visiblePour(f, role)) return [];
      if (cherche && !simple(`${f.numero} ${f.titre} ${element.texte}`).includes(cherche)) return [];
      return [{
        element,
        titre: f.titre,
        versionNumero: versionValidee(f)!.numero,
        image: versionValidee(f)!.image ?? null,
        prevue: f.supports.some((s) => s.toLowerCase() === support.toLowerCase()),
        dejaLe: sorties.get(f.numero) ?? null,
      }];
    })
    .sort((a, b) => rang(a) - rang(b));
}
