/**
 * Restaurer : on prépare la copie à part, on la contrôle, on montre ce qu'elle contient.
 * La confirmation sauvegarde l'état actuel, puis remplace tout d'un seul geste.
 */
import { randomBytes } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { dechiffrer } from '@console/donnees';
import { aEteindreALaRestauration, type Role } from '@console/noyau';
import { ouvrirBase, type Base } from '@/serveur/base';
import { ErreurConsole, SaisieInvalide } from '@/serveur/erreurs';
import { executer, type Demande } from '@/serveur/executer';
import { chargerToutesLesFiches } from '@/serveur/fiches';
import { adapter, controler, lireEtat } from '@/serveur/restauration';
import { PROPRIETAIRE } from '@/serveur/roles';
import { listerSauvegardes, sauvegarderMaintenant } from '@/serveur/sauvegarde';
import { exiger } from './acces';
import { dossierTravail } from './export';

export const COPIE_MAX = 60 * 1024 * 1024;
export const MOT_A_TAPER = 'RESTAURER';
const DUREE_PREPARATION_MS = 3_600_000;
const JETON = /^[a-f0-9]{32}$/;

export type Source = { copie: Uint8Array; phrase: string } | { sauvegarde: string };

export interface ApercuRestauration {
  jeton: string;
  dernierChangement: string | null;
  fiches: number;
  /** Fiches allumées dans la copie qui arriveront éteintes. */
  aEteindre: { numero: string; titre: string }[];
  resteAllumees: number;
  comptes: { identifiant: string; nom: string; role: Role; actif: boolean }[];
}

/** Efface les préparations abandonnées : elles contiennent des données en clair. */
function nettoyer(base: Base): void {
  let noms: string[] = [];
  try {
    noms = readdirSync(dossierTravail(base));
  } catch {
    return;
  }
  for (const nom of noms) {
    const chemin = path.join(dossierTravail(base), nom);
    if (Date.now() - statSync(chemin).mtimeMs > DUREE_PREPARATION_MS) rmSync(chemin, { recursive: true, force: true });
  }
}

function apercevoir(base: Base, preparee: Base, jeton: string): ApercuRestauration {
  const copiees = chargerToutesLesFiches(preparee.db);
  const eteintes = aEteindreALaRestauration(chargerToutesLesFiches(base.db), copiees, new Date().toISOString());
  const comptes = preparee.db.prepare('SELECT identifiant, nom, role, actif FROM comptes ORDER BY nom').all() as {
    identifiant: string;
    nom: string;
    role: Role;
    actif: number;
  }[];
  return {
    jeton,
    dernierChangement: (preparee.db.prepare('SELECT max(le) AS le FROM journal').get() as { le: string | null }).le,
    fiches: copiees.length,
    aEteindre: eteintes.map((f) => ({ numero: f.numero, titre: f.titre })),
    resteAllumees: copiees.filter((f) => f.allumee).length - eteintes.length,
    comptes: comptes.map((c) => ({ ...c, actif: c.actif === 1 })),
  };
}

export async function preparerRestauration(base: Base, demande: Demande, source: Source): Promise<ApercuRestauration> {
  const session = exiger(base, demande);
  let octets: Uint8Array;
  if ('sauvegarde' in source) {
    // Le nom reçu n'est jamais un chemin : il doit être dans la liste.
    const trouvee = listerSauvegardes(base.dossier).find((s) => s.nom === source.sauvegarde);
    if (!trouvee) throw new SaisieInvalide('Cette sauvegarde n’existe plus.');
    octets = readFileSync(trouvee.chemin);
  } else {
    if (source.copie.byteLength === 0) throw new SaisieInvalide('Choisissez un fichier.');
    if (source.copie.byteLength > COPIE_MAX) throw new SaisieInvalide('Ce fichier est trop gros : 60 Mo au plus.');
    const clair = await dechiffrer(source.copie, source.phrase.slice(0, 500));
    if (!clair.ok) throw new SaisieInvalide(clair.erreurs[0]!.message);
    octets = clair.valeur;
  }
  nettoyer(base);
  const jeton = randomBytes(16).toString('hex');
  const dossier = path.join(dossierTravail(base), jeton);
  mkdirSync(dossier, { recursive: true, mode: 0o700 });
  try {
    const chemin = path.join(dossier, 'console.sqlite');
    writeFileSync(chemin, octets, { mode: 0o600 });
    controler(chemin);
    writeFileSync(path.join(dossier, 'compte'), session.compte.id);
    const preparee = await ouvrirBase({ dossier });
    try {
      return apercevoir(base, preparee, jeton);
    } finally {
      preparee.fermer();
    }
  } catch (erreur) {
    rmSync(dossier, { recursive: true, force: true });
    throw erreur;
  }
}

function dossierPrepare(base: Base, jeton: string, compteId: string): string {
  const absente = new ErreurConsole('Cette préparation n’est plus là. Recommencez.');
  if (!JETON.test(jeton)) throw absente;
  const dossier = path.join(dossierTravail(base), jeton);
  try {
    if (readFileSync(path.join(dossier, 'compte'), 'utf8') !== compteId) throw absente;
  } catch {
    throw absente;
  }
  return dossier;
}

export function annulerRestauration(base: Base, demande: Demande, jeton: string): void {
  const session = exiger(base, demande);
  rmSync(dossierPrepare(base, jeton, session.compte.id), { recursive: true, force: true });
}

/**
 * Après cela, toutes les sessions sont fermées, la vôtre comprise. Rend le nombre de fiches éteintes.
 * De la sauvegarde de l'état actuel jusqu'à la fin, tout autre geste est refusé avec un message.
 */
export async function restaurer(
  base: Base,
  demande: Demande,
  saisie: { jeton: string; mot: string },
): Promise<{ eteintes: number }> {
  const session = exiger(base, demande);
  if (saisie.mot.trim() !== MOT_A_TAPER) {
    throw new SaisieInvalide(`Tapez le mot ${MOT_A_TAPER} pour confirmer.`, { mot: `Tapez ${MOT_A_TAPER}.` });
  }
  const dossier = dossierPrepare(base, saisie.jeton, session.compte.id);
  // Refuse aussi une seconde restauration pendant la première.
  executer(base, demande, { nom: 'donnees.restauration_demandee', roles: PROPRIETAIRE }, () => {});
  base.enRestauration = true;
  try {
    await base.sauvegardeur.attendre();
    base.sauvegardeur.arreter();
    const preparee = await ouvrirBase({ dossier });
    let eteintes: number;
    try {
      await sauvegarderMaintenant(base.db, base.dossier);
      eteintes = adapter(lireEtat(base.db), preparee, {
        auteur: session.compte,
        action: 'donnees.restauration',
        details: { geste: 'restauration' },
      }).length;
      // Toutes les pages en un seul pas : personne n'écrit au milieu.
      await preparee.db.backup(base.db.name, { progress: () => 0x7fffffff });
    } finally {
      preparee.fermer();
    }
    rmSync(dossier, { recursive: true, force: true });
    return { eteintes };
  } finally {
    // Aussi après un échec : la sauvegarde en attente a été arrêtée plus haut.
    base.enRestauration = false;
    base.sauvegardeur.declencher();
  }
}
