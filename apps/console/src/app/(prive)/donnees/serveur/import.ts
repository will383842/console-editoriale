import { createHash } from 'node:crypto';
import { LIMITES, imagesDuFichier, preparerImport, type Apercu, type Preparation } from '@console/donnees';
import { changerNiveau } from '@console/noyau';
import { z } from 'zod';
import type { Base, Sql } from '@/serveur/base';
import type { Ecriture } from '@/serveur/contexte';
import { ErreurConsole, SaisieInvalide } from '@/serveur/erreurs';
import { executer, type Demande } from '@/serveur/executer';
import { chargerToutesLesFiches, creerFiche, enregistrerFiche, lireFiche } from '@/serveur/fiches';
import { PLEIN, enregistrerImage, imageConnue, poidsDesImages, type ImageTraitee } from '@/serveur/images';
import { ecrireJournal } from '@/serveur/journal';
import { ajouterType, ecrireReglage, lireReglage } from '@/serveur/reglages';
import { PROPRIETAIRE } from '@/serveur/roles';
import { traiterImage } from '@/serveur/traitement-images';
import { valider } from '@/serveur/validation';
import { exiger } from './acces';
import { lireTypesComplets, lireUsages } from './lecture';

/** 40 Mo d'images font 54 Mo en base64. Reste sous l'envoi maximal de Next (61 Mo). */
export const IMPORT_MAX = 60 * 1024 * 1024;

/** Pour chaque empreinte du fichier : l'image contrôlée et réencodée, ou la raison du refus. */
export type ImagesImport = Map<string, { empreinte: string; image?: ImageTraitee } | { erreur: string }>;

/**
 * Chaque image du fichier repasse par le même contrôle que l'écran. Fait avant l'aperçu et
 * avant l'écriture, hors transaction. Une image déjà rangée ici, au bit près, est reprise.
 */
export async function preparerImagesImport(base: Base, demande: Demande, octets: Uint8Array): Promise<ImagesImport> {
  exiger(base, demande);
  controlerTaille(octets);
  const images: ImagesImport = new Map();
  for (const { empreinte, octets: recus } of imagesDuFichier(octets)) {
    const reelle = createHash('sha256').update(recus).digest('hex');
    if (imageConnue(base.db, reelle)) {
      images.set(empreinte, { empreinte: reelle });
      continue;
    }
    try {
      const image = await traiterImage(recus);
      images.set(empreinte, { empreinte: image.empreinte, image });
    } catch (erreur) {
      if (!(erreur instanceof ErreurConsole)) throw erreur;
      images.set(empreinte, { erreur: erreur.message });
    }
  }
  return images;
}

const options = z.strictObject({
  typeParDefaut: z.string().max(60).optional(),
  garderValidations: z.boolean().default(false),
  remplacer: z.array(z.string().max(40)).max(50_000).default([]),
});
export type ChoixImport = z.input<typeof options>;

function controlerTaille(octets: Uint8Array): void {
  if (octets.byteLength === 0) throw new SaisieInvalide('Choisissez un fichier.');
  if (octets.byteLength > IMPORT_MAX) throw new SaisieInvalide('Ce fichier est trop gros : 60 Mo au plus.');
}

/** Les images citées par ce qui sera écrit, et absentes de la base. */
function imagesNouvelles(db: Sql, preparation: Preparation, images: ImagesImport): ImageTraitee[] {
  const traitees = new Map(
    [...images.values()].flatMap((i) => ('image' in i && i.image ? [[i.empreinte, i.image] as const] : [])),
  );
  return preparation.images.flatMap((e) => (!imageConnue(db, e) && traitees.has(e) ? [traitees.get(e)!] : []));
}

interface Lu {
  preparation: Preparation;
  /** Fiches remplacées dont le niveau reste le même : il change d'un cran à la fois. */
  niveauxGardes: string[];
  /** Change si le fichier, les choix ou la base changent. */
  empreinte: string;
}

function lire(
  db: Sql, octets: Uint8Array, choix: ChoixImport, auteur: string, maintenant: string, images: ImagesImport,
): Lu {
  controlerTaille(octets);
  const voulu = valider(options, choix);
  const fiches = chargerToutesLesFiches(db);
  const preparation = preparerImport(
    octets,
    { fiches, types: lireTypesComplets(db), usages: lireUsages(db) },
    { ...voulu, typeParDefaut: voulu.typeParDefaut || undefined, maintenant, auteur, images },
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
  // Seules les images qui ne sont pas déjà ici « arrivent », et pèsent.
  const nouvelles = imagesNouvelles(db, preparation, images);
  preparation.apercu.images = nouvelles.length;
  const poids = nouvelles.reduce((n, i) => n + i.octets.byteLength + i.vignette.byteLength, 0);
  if (poidsDesImages(db) + poids > LIMITES.images) preparation.apercu.erreurs.push({ endroit: 'images', message: PLEIN });
  const etat = db.prepare('SELECT count(*) AS n, total(revision) AS r FROM fiches').get();
  const empreinte = createHash('sha256').update(octets).update(JSON.stringify([voulu, etat])).digest('hex');
  return { preparation, niveauxGardes, empreinte };
}

export interface ApercuEcran extends Apercu {
  niveauxGardes: string[];
  empreinte: string;
}

/** Ce qui serait écrit. Rien n'est modifié. */
export function apercuImport(
  base: Base, demande: Demande, octets: Uint8Array, choix: ChoixImport, images: ImagesImport = new Map(),
): ApercuEcran {
  const session = exiger(base, demande);
  const lu = lire(base.db, octets, choix, session.compte.identifiant, new Date().toISOString(), images);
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
  images: ImagesImport = new Map(),
): BilanImport {
  return executer(base, demande, { nom: 'donnees.import', roles: PROPRIETAIRE }, (e) => {
    const lu = lire(e.db, octets, choix, e.session.compte.identifiant, e.maintenant, images);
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
    // Les images d'abord : les versions les citent. Trop d'images : tout l'import est annulé.
    for (const image of imagesNouvelles(e.db, preparation, images)) enregistrerImage(e, image);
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
