/** Types de contenu et étiquettes. Réservé au propriétaire. */
import { z } from 'zod';
import type { Base, Sql } from '@/serveur/base';
import type { Ecriture } from '@/serveur/contexte';
import { Introuvable, SaisieInvalide } from '@/serveur/erreurs';
import { executer, type Demande } from '@/serveur/executer';
import { enregistrerFiche, lireFiche } from '@/serveur/fiches';
import { ajouterType } from '@/serveur/reglages';
import { PROPRIETAIRE } from '@/serveur/roles';
import { valider } from '@/serveur/validation';

const action = (nom: string) => ({ nom, roles: PROPRIETAIRE });
const nomType = z.string().trim().min(1, 'Indiquez un nom.').max(60, '60 caractères au plus.');

/** « Étude de cas » devient « etude-de-cas ». */
export const codeDepuisNom = (nom: string) =>
  nom
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);

export function creerType(base: Base, demande: Demande, saisie: { nom: string; lettres: string }): void {
  const nom = valider(nomType, saisie.nom);
  const prefixe = saisie.lettres.trim().toUpperCase();
  if (!/^[A-Z]{2,6}$/.test(prefixe)) {
    const message = 'De 2 à 6 lettres, sans accent ni chiffre.';
    throw new SaisieInvalide(message, { lettres: message });
  }
  executer(base, demande, action('type.ajoute'), (e) => ajouterType(e, { code: codeDepuisNom(nom), nom, prefixe }));
}

/** Le code et les lettres ne changent jamais : les numéros déjà donnés en dépendent. */
export function modifierType(
  base: Base,
  demande: Demande,
  saisie: { code: string; nom?: string; actif?: boolean },
): void {
  const voulu = valider(
    z.strictObject({ code: z.string().max(60), nom: nomType.optional(), actif: z.boolean().optional() }),
    saisie,
  );
  executer(base, demande, action('type.modifie'), ({ db, noter }) => {
    const { changes } = db
      .prepare('UPDATE types SET nom = coalesce(?, nom), actif = coalesce(?, actif) WHERE code = ?')
      .run(voulu.nom ?? null, voulu.actif === undefined ? null : Number(voulu.actif), voulu.code);
    if (!changes) throw new Introuvable();
    noter(voulu.code, { geste: 'type', nom: voulu.nom, actif: voulu.actif });
  });
}

export interface EtiquetteEcran {
  id: number;
  nom: string;
  fiches: number;
}

export function listerEtiquettes(db: Sql): EtiquetteEcran[] {
  return db
    .prepare(
      `SELECT e.id, e.nom, count(fe.fiche_id) AS fiches FROM etiquettes e
       LEFT JOIN fiche_etiquettes fe ON fe.etiquette_id = e.id GROUP BY e.id ORDER BY e.nom COLLATE NOCASE`,
    )
    .all() as EtiquetteEcran[];
}

const nomEtiquette = z.string().trim().min(1, 'Indiquez un nom.').max(60, '60 caractères au plus.');

function etiquette(db: Sql, id: number): { id: number; nom: string } {
  const ligne = db.prepare('SELECT id, nom FROM etiquettes WHERE id = ?').get(id) as
    | { id: number; nom: string }
    | undefined;
  if (!ligne) throw new Introuvable('Cette étiquette n’existe plus.');
  return ligne;
}

const numerosAvec = (db: Sql, id: number) =>
  (
    db
      .prepare('SELECT f.numero FROM fiches f JOIN fiche_etiquettes fe ON fe.fiche_id = f.id WHERE fe.etiquette_id = ?')
      .all(id) as { numero: string }[]
  ).map((l) => l.numero);

/** Réécrit chaque fiche concernée : la recherche et l'historique suivent. */
function reecrire(e: Ecriture, numeros: string[], changer: (noms: string[]) => string[]): void {
  for (const numero of numeros) {
    const lue = lireFiche(e, numero)!;
    const noms = changer(lue.fiche.etiquettes);
    const uniques = noms.filter((n, i) => noms.findIndex((m) => m.toLowerCase() === n.toLowerCase()) === i);
    enregistrerFiche(e, { ...lue.fiche, etiquettes: uniques }, lue.revision);
  }
}

export function renommerEtiquette(base: Base, demande: Demande, saisie: { id: number; nom: string }): void {
  const { id, nom } = valider(z.strictObject({ id: z.int().positive(), nom: nomEtiquette }), saisie);
  executer(base, demande, action('etiquette.renommee'), (e) => {
    const avant = etiquette(e.db, id);
    if (e.db.prepare('SELECT 1 FROM etiquettes WHERE nom = ? AND id <> ?').get(nom, id)) {
      const message = 'Ce nom existe déjà. Utilisez « Réunir ».';
      throw new SaisieInvalide(message, { nom: message });
    }
    const numeros = numerosAvec(e.db, id);
    e.db.prepare('UPDATE etiquettes SET nom = ? WHERE id = ?').run(nom, id);
    reecrire(e, numeros, (noms) => noms);
    e.noter(nom, { geste: 'etiquette_renommee', avant: avant.nom });
  });
}

/** Les fiches de `source` prennent `cible`, puis `source` disparaît. */
export function fusionnerEtiquettes(base: Base, demande: Demande, saisie: { source: number; cible: number }): void {
  const voulu = valider(z.strictObject({ source: z.int().positive(), cible: z.int().positive() }), saisie);
  if (voulu.source === voulu.cible) throw new SaisieInvalide('Choisissez deux étiquettes différentes.');
  executer(base, demande, action('etiquette.fusionnee'), (e) => {
    const source = etiquette(e.db, voulu.source);
    const cible = etiquette(e.db, voulu.cible);
    reecrire(e, numerosAvec(e.db, source.id), (noms) =>
      noms.map((n) => (n.toLowerCase() === source.nom.toLowerCase() ? cible.nom : n)),
    );
    e.db.prepare('DELETE FROM etiquettes WHERE id = ?').run(source.id);
    e.noter(cible.nom, { geste: 'etiquettes_reunies', avant: source.nom });
  });
}
