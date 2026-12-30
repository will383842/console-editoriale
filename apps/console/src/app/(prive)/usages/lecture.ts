/** Ce que montrent « Aujourd'hui » et « Où c'est sorti ». Les règles viennent du noyau. */
import {
  ajouterJours, blocagesAllumage, exportables, jourParis, prochainAllumagePossible, statut, versionEnAttente, vuesPour,
  type CodeBlocage, type Fiche, type Instant, type Jour,
} from '@console/noyau';
import type { Lecture } from '@/serveur/contexte';
import { chargerToutesLesFiches, conditionVisibilite, dernierAllumage } from '@/serveur/fiches';
import { listerSupports } from '@/serveur/reglages';

/** Les droits sont annoncés à partir de ce nombre de jours avant leur fin. */
export const JOURS_AVANT_FIN_DES_DROITS = 60;
export const SORTIES_PAR_PAGE = 25;
/** « Aujourd'hui » : lignes montrées par bloc, puis par page derrière « Tout voir ». */
export const LIGNES_PAR_BLOC = 3;
export const LIGNES_PAR_PAGE = 20;
/** Les fiches prêtes regardées pour en proposer une à allumer : chaque question relit toutes les fiches. */
const PRETES_REGARDEES = 10;

export interface LigneFiche {
  numero: string;
  titre: string;
  type: string;
}
export interface LigneRetenue extends LigneFiche {
  raisons: string[];
}
export interface LigneDatee extends LigneFiche {
  le: Jour;
  passe: boolean;
}

const ligne = (f: Fiche): LigneFiche => ({ numero: f.numero, titre: f.titre, type: f.type });

/** Toutes les fiches pour les règles, et celles que ce rôle peut lire. */
function charger({ db, session }: Lecture) {
  const toutes = chargerToutesLesFiches(db);
  const vues = vuesPour(toutes, session.compte.role);
  return { toutes, vues };
}

/** Ce qui retient hors de l'export une fiche allumée. Les gestes d'allumage ne comptent pas ici. */
const SANS_OBJET: CodeBlocage[] = [
  'role_insuffisant', 'deja_allumee', 'cadence', 'premiere_confirmation', 'seconde_confirmation_trop_tot',
];

function raisonsRetenue(f: Fiche, lecture: Lecture, toutes: Fiche[], maintenant: Instant): string[] {
  const raisons = blocagesAllumage(f, {
    role: lecture.session.compte.role, maintenant, fiches: toutes, dernierAllumage: null,
  })
    .filter((b) => !SANS_OBJET.includes(b.code))
    // Seuls les numéros de dépendances sont montrés : le noyau a déjà retiré les fiches cachées.
    .map((b) => (b.code === 'dependance_eteinte' && b.fiches?.length ? `${b.message} (${b.fiches.join(', ')})` : b.message));
  return raisons.length > 0 ? raisons : ['Une fiche dont elle dépend est éteinte ou absente.'];
}

/** Numéros des fiches visibles qui ont une sortie non retirée. */
function numerosEnLigne({ db, session }: Lecture): Set<string> {
  const lignes = db
    .prepare(
      `SELECT DISTINCT f.numero FROM usages u JOIN fiches f ON f.id = u.fiche_id
       WHERE u.retire_le IS NULL AND ${conditionVisibilite(session.compte.role)}`,
    )
    .all() as { numero: string }[];
  return new Set(lignes.map((l) => l.numero));
}

/**
 * La fiche dont le texte est à écrire en premier : celle qu'une fiche prête attend, sinon une fiche « ouverte »,
 * sinon la première en réserve. Une fiche « jamais » n'est pas proposée.
 */
function prochaineAEcrire(actives: Fiche[]): (LigneFiche & { attenduePar: string | null }) | null {
  const sansTexte = actives.filter((f) => f.niveau !== 'jamais' && statut(f) === 'reserve');
  for (const prete of actives.filter((f) => statut(f) === 'pret')) {
    const manque = sansTexte.find((f) => prete.dependances.includes(f.numero));
    if (manque) return { ...ligne(manque), attenduePar: prete.titre };
  }
  const premiere = sansTexte.find((f) => f.niveau === 'ouvert') ?? sansTexte[0];
  return premiere ? { ...ligne(premiere), attenduePar: null } : null;
}

/** `page` : la page des fiches retenues dont on veut les raisons. */
export function lireAujourdhui(lecture: Lecture, maintenant: Instant, page = 1) {
  const { toutes, vues } = charger(lecture);
  const completes = new Map(toutes.map((f) => [f.numero, f]));
  const jour = jourParis(maintenant);
  const dehors = new Set(exportables(toutes, maintenant).map((f) => f.numero));
  const enLigne = numerosEnLigne(lecture);
  const actives = vues.filter((f) => f.archiveeLe === null);
  const allumees = actives.filter((f) => f.allumee);
  const parDate = (a: LigneDatee, b: LigneDatee) => a.le.localeCompare(b.le) || a.numero.localeCompare(b.numero);
  const limiteDroits = ajouterJours(jour, JOURS_AVANT_FIN_DES_DROITS);
  const dernier = dernierAllumage(lecture.db);
  const parStatut = { reserve: 0, a_valider: 0, pret: 0, allume: 0, archive: 0 };
  for (const f of actives) parStatut[statut(f)]++;
  const ctx = { role: lecture.session.compte.role, maintenant, fiches: toutes, dernierAllumage: dernier };
  const aAllumer = actives
    .filter((f) => statut(f) === 'pret')
    .slice(0, PRETES_REGARDEES)
    .find((f) => blocagesAllumage(completes.get(f.numero)!, ctx).length === 0);
  const retenues = allumees.filter((f) => !dehors.has(f.numero));
  // Chaque raison relit toutes les fiches : on ne la cherche que pour la page montrée.
  const debut = (Math.min(page, Math.max(1, Math.ceil(retenues.length / LIGNES_PAR_PAGE))) - 1) * LIGNES_PAR_PAGE;

  return {
    /** Combien de fiches à chaque étape, parmi celles que ce rôle voit. */
    parStatut,
    /** Une fiche prête que rien ne bloque, si ce rôle peut l'allumer. */
    aAllumer: aAllumer ? ligne(aAllumer) : null,
    aEcrire: prochaineAEcrire(actives),
    allumees: allumees.filter((f) => dehors.has(f.numero)).map(ligne),
    retenues: retenues.map((f, i): LigneRetenue => ({
      ...ligne(f),
      raisons:
        i >= debut && i < debut + LIGNES_PAR_PAGE ? raisonsRetenue(completes.get(f.numero)!, lecture, toutes, maintenant) : [],
    })),
    // Une fiche archivée encore en ligne reste signalée. Les « retenues » ont déjà leur ligne.
    eteintesEnLigne: vues.filter((f) => !f.allumee && enLigne.has(f.numero)).map(ligne),
    aValider: actives
      .filter((f) => statut(f) === 'a_valider' || (f.allumee && versionEnAttente(f) !== null))
      .map(ligne),
    rappels: actives
      .flatMap((f): LigneDatee[] => (f.rappelLe !== null && f.rappelLe <= jour ? [{ ...ligne(f), le: f.rappelLe, passe: f.rappelLe < jour }] : []))
      .sort(parDate),
    droits: actives
      .flatMap((f): LigneDatee[] => {
        const fin = f.droits.finLe;
        return fin !== null && f.niveau !== 'jamais' && fin <= limiteDroits ? [{ ...ligne(f), le: fin, passe: fin < jour }] : [];
      })
      .sort(parDate),
    prochainAllumage: prochainAllumagePossible(dernier, maintenant),
    jour,
  };
}

export type Vue = 'support' | 'fiche';
export interface LigneSortie {
  id: string;
  numero: string;
  titre: string;
  type: string;
  support: string;
  lien: string | null;
  texteExact: string;
  sortiLe: Jour;
  retireLe: Jour | null;
  tiersNonMaitrise: boolean;
  /** Vrai si la fiche n'est plus publique alors que ce lien est encore en ligne. */
  aRetirer: 'eteinte' | 'retenue' | null;
}

/** Les sorties notées, rangées par support ou par fiche, et ce qui reste à retirer. */
export function lireSorties(lecture: Lecture, maintenant: Instant, { vue, page = 1 }: { vue: Vue; page?: number }) {
  const { db, session } = lecture;
  const toutes = chargerToutesLesFiches(db);
  const dehors = new Set(exportables(toutes, maintenant).map((f) => f.numero));
  const allumees = new Set(toutes.filter((f) => f.allumee).map((f) => f.numero));
  const de = `FROM usages u JOIN fiches f ON f.id = u.fiche_id WHERE ${conditionVisibilite(session.compte.role)}`;
  const { total } = db.prepare(`SELECT count(*) AS total ${de}`).get() as { total: number };
  const pages = Math.max(1, Math.ceil(total / SORTIES_PAR_PAGE));
  const courante = Math.min(pages, Math.max(1, Math.trunc(page) || 1));
  const ordre = vue === 'fiche' ? 'f.numero, u.sorti_le DESC' : 'u.support COLLATE NOCASE, u.sorti_le DESC';
  const lignes = db
    .prepare(`SELECT u.*, f.numero, f.titre, f.type ${de} ORDER BY ${ordre}, u.rowid DESC LIMIT ? OFFSET ?`)
    .all(SORTIES_PAR_PAGE, (courante - 1) * SORTIES_PAR_PAGE) as {
    id: string; numero: string; titre: string; type: string; support: string; lien: string | null; texte_exact: string;
    sorti_le: string; retire_le: string | null; tiers_non_maitrise: number;
  }[];
  const enLigne = numerosEnLigne(lecture);
  return {
    total,
    page: courante,
    pages,
    lignes: lignes.map((l): LigneSortie => ({
      id: l.id,
      numero: l.numero,
      titre: l.titre,
      type: l.type,
      support: l.support,
      lien: l.lien,
      texteExact: l.texte_exact,
      sortiLe: l.sorti_le,
      retireLe: l.retire_le,
      tiersNonMaitrise: l.tiers_non_maitrise === 1,
      aRetirer: l.retire_le !== null || dehors.has(l.numero) ? null : allumees.has(l.numero) ? 'retenue' : 'eteinte',
    })),
    alertes: toutes
      .filter((f) => enLigne.has(f.numero) && !dehors.has(f.numero))
      .map((f) => ({ ...ligne(f), allumee: f.allumee })),
  };
}

/** Les fiches visibles qui ont un texte : on peut noter leur sortie. */
export function fichesAvecTexte(lecture: Lecture): LigneFiche[] {
  return charger(lecture).vues.filter((f) => f.versions.length > 0).map(ligne);
}

/** Les supports connus : ceux que ce rôle peut voir sur des fiches, et ceux déjà notés sur les sorties. */
export function supportsConnus(lecture: Lecture): string[] {
  const { db, session } = lecture;
  const sortis = db
    .prepare(`SELECT u.support AS nom FROM usages u JOIN fiches f ON f.id = u.fiche_id WHERE ${conditionVisibilite(session.compte.role)}`)
    .all() as { nom: string }[];
  // Un même support écrit avec d'autres majuscules n'est proposé qu'une fois.
  const uniques = new Map([...sortis.map((s) => s.nom), ...listerSupports(lecture)].map((n) => [n.toLowerCase(), n]));
  return [...uniques.values()].sort((a, b) => a.localeCompare(b, 'fr'));
}
