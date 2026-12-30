import { createHash } from 'node:crypto';
import { preparerImport, type Apercu, type Preparation } from '@console/donnees';
import { changerNiveau } from '@console/noyau';
import { z } from 'zod';
import type { Base, Sql } from '@/serveur/base';
import type { Ecriture } from '@/serveur/contexte';
import { ErreurConsole, SaisieInvalide } from '@/serveur/erreurs';
import { executer, type Demande } from '@/serveur/executer';
import { chargerToutesLesFiches, creerFiche, enregistrerFiche, lireFiche } from '@/serveur/fiches';
import { ecrireJournal } from '@/serveur/journal';
import { ajouterType, ecrireReglage, lireReglage } from '@/serveur/reglages';
import { PROPRIETAIRE } from '@/serveur/roles';
import { valider } from '@/serveur/validation';
import { exiger } from './acces';
import { lireTypesComplets, lireUsages } from './lecture';

export const IMPORT_MAX = 20 * 1024 * 1024;

const options = z.strictObject({
  typeParDefaut: z.string().max(60).optional(),
  garderValidations: z.boolean().default(false),
  remplacer: z.array(z.string().max(40)).max(50_000).default([]),
});
export type ChoixImport = z.input<typeof options>;

function controlerTaille(octets: Uint8Array): void {
  if (octets.byteLength === 0) throw new SaisieInvalide('Choisissez un fichier.');
  if (octets.byteLength > IMPORT_MAX) throw new SaisieInvalide('Ce fichier est trop gros : 20 Mo au plus.');
}

interface Lu {
  preparation: Preparation;
  /** Fiches remplacées dont le niveau reste le même : il change d'un cran à la fois. */
  niveauxGardes: string[];
  /** Change si le fichier, les choix ou la base changent. */
  empreinte: string;
}

function lire(db: Sql, octets: Uint8Array, choix: ChoixImport, auteur: string, maintenant: string): Lu {
  controlerTaille(octets);
  const voulu = valider(options, choix);
  const fiches = chargerToutesLesFiches(db);
  const preparation = preparerImport(
    octets,
    { fiches, types: lireTypesComplets(db), usages: lireUsages(db) },
    { ...voulu, typeParDefaut: voulu.typeParDefaut || undefined, maintenant, auteur },
  );
  const presentes = new Map(fiches.map((f) => [f.numero, f]));
  const niveauxGardes: string[] = [];
  for (const ecrite of preparation.fiches) {
    const avant = presentes.get(ecrite.fiche.numero);
    if (!avant) continue;
    const change = changerNiveau({ ...avant, allumee: false }, ecrite.fiche.niveau, 'proprietaire');
    if (!change.ok) {
      niveauxGardes.push(avant.numero);
      ecrite.fiche = { ...ecrite.fiche, niveau: avant.niveau };
    }
  }
  const etat = db.prepare('SELECT count(*) AS n, total(revision) AS r FROM fiches').get();
  const empreinte = createHash('sha256').update(octets).update(JSON.stringify([voulu, etat])).digest('hex');
  return { preparation, niveauxGardes, empreinte };
}

export interface ApercuEcran extends Apercu {
  niveauxGardes: string[];
  empreinte: string;
}

/** Ce qui serait écrit. Rien n'est modifié. */
export function apercuImport(base: Base, demande: Demande, octets: Uint8Array, choix: ChoixImport): ApercuEcran {
  const session = exiger(base, demande);
  const lu = lire(base.db, octets, choix, session.compte.identifiant, new Date().toISOString());
  return { ...lu.preparation.apercu, niveauxGardes: lu.niveauxGardes, empreinte: lu.empreinte };
}

function ajouterLeReste(ecriture: Ecriture, preparation: Preparation, baseVide: boolean): void {
  const { db } = ecriture;
  const ficheDe = db.prepare('SELECT id FROM fiches WHERE numero = ?');
  const usage = db.prepare(
    `INSERT INTO usages (id, fiche_id, version_numero, support, lien, texte_exact, sorti_le, retire_le, tiers_non_maitrise)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const u of preparation.usages) {
    const { id } = ficheDe.get(u.fiche) as { id: number };
    usage.run(u.id, id, u.versionNumero, u.support, u.lien, u.texteExact, u.sortiLe, u.retireLe, Number(u.tiersNonMaitrise));
  }
  // L'historique d'ailleurs ne rejoint qu'une console sans fiche : sinon il se mêlerait au vôtre.
  if (baseVide) {
    for (const j of preparation.journal) ecrireJournal(db, j);
  }
  for (const [cle, valeur] of Object.entries(preparation.reglages)) {
    if (lireReglage(db, cle) === null) ecrireReglage(ecriture, cle, valeur);
  }
}

export interface BilanImport {
  creees: number;
  remplacees: number;
}

/** Écrit exactement ce que l'aperçu a montré. Rien n'est jamais allumé. */
export function importer(
  base: Base,
  demande: Demande,
  octets: Uint8Array,
  choix: ChoixImport,
  empreinte: string,
): BilanImport {
  return executer(base, demande, { nom: 'donnees.import', roles: PROPRIETAIRE }, (e) => {
    const lu = lire(e.db, octets, choix, e.session.compte.identifiant, e.maintenant);
    if (lu.empreinte !== empreinte) {
      throw new ErreurConsole('Quelque chose a changé depuis l’aperçu. Regardez-le à nouveau.');
    }
    const { preparation } = lu;
    if (preparation.fiches.length === 0) throw new ErreurConsole('Il n’y a rien à importer.');
    const baseVide = !e.db.prepare('SELECT 1 FROM fiches LIMIT 1').get();
    for (const t of preparation.types) {
      ajouterType(e, { code: t.code, nom: t.nom, prefixe: t.prefixe });
      e.db.prepare('UPDATE types SET actif = ?, ordre = ? WHERE code = ?').run(Number(t.actif), t.ordre, t.code);
    }
    const bilan = { creees: 0, remplacees: 0 };
    for (const { action, fiche } of preparation.fiches) {
      if (action === 'creer') {
        const { allumee: _a, allumeeLe: _b, eteinteLe: _c, ...reste } = fiche;
        void [_a, _b, _c];
        creerFiche(e, reste);
        bilan.creees += 1;
      } else {
        const actuelle = lireFiche(e, fiche.numero)!;
        enregistrerFiche(e, fiche, actuelle.revision);
        bilan.remplacees += 1;
      }
    }
    ajouterLeReste(e, preparation, baseVide);
    e.noter(null, { geste: 'import', format: preparation.apercu.format, ...bilan });
    return bilan;
  });
}
